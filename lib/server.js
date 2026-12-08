const crypto = require("crypto");
const IS_SECURE = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
const COOKIE_NAME = IS_SECURE ? "__Host-personnel_session" : "personnel_session";
const SESSION_SECONDS = 8 * 60 * 60;
const attempts = new Map();
function env(name) { const value = process.env[name]; if (!value) throw new Error("Missing required environment variable: " + name); return value; }
function sessionSecret() { const secret = env("SESSION_SECRET"); if (secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters"); return secret; }
function sendError(res, status, message) { return res.status(status).json({ error: message }); }
function requireMethod(req, res, method) { if (req.method !== method) { res.setHeader("Allow", method); sendError(res, 405, "Method not allowed"); return false; } return true; }
function sessionCookie(token, maxAge) { return [COOKIE_NAME + "=" + token, "Path=/", "HttpOnly", "SameSite=Strict", IS_SECURE ? "Secure" : "", "Max-Age=" + maxAge].filter(Boolean).join("; "); }
function clearSessionCookie() { return [COOKIE_NAME + "=", "Path=/", "HttpOnly", "SameSite=Strict", IS_SECURE ? "Secure" : "", "Max-Age=0"].filter(Boolean).join("; "); }
function parseCookies(header) { const result = {}; String(header || "").split(";").forEach(function (part) { const index = part.indexOf("="); if (index > 0) result[part.slice(0, index).trim()] = part.slice(index + 1).trim(); }); return result; }
function sign(value) { return crypto.createHmac("sha256", sessionSecret()).update(value).digest("base64url"); }
function createSession() { const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })).toString("base64url"); return payload + "." + sign(payload); }
function getSession(req) {
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME]; if (!token) return false;
  const parts = token.split("."); if (parts.length !== 2) return false;
  try { const expected = Buffer.from(sign(parts[0])); const actual = Buffer.from(parts[1]); if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return false; const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")); return Number(payload.exp) > Math.floor(Date.now() / 1000); } catch (_) { return false; }
}
function requireSession(req, res) { if (!getSession(req)) { sendError(res, 401, "Authentication required"); return false; } return true; }
function checkOrigin(req, res) { const origin = req.headers.origin; if (!origin) return true; const host = req.headers["x-forwarded-host"] || req.headers.host; const proto = req.headers["x-forwarded-proto"] || "https"; if (host && origin !== proto + "://" + host) { sendError(res, 403, "Cross-origin request rejected"); return false; } return true; }
function verifyPassword(password, encoded) { const parts = String(encoded || "").split("$"); if (parts.length !== 3 || parts[0] !== "scrypt") return false; try { const expected = Buffer.from(parts[2], "base64url"); const actual = crypto.scryptSync(String(password), Buffer.from(parts[1], "base64url"), expected.length); return expected.length === actual.length && crypto.timingSafeEqual(expected, actual); } catch (_) { return false; } }
function allowLoginAttempt(ip) { const now = Date.now(); const entry = attempts.get(ip) || { count: 0, resetAt: now + 15 * 60 * 1000 }; if (entry.resetAt <= now) { entry.count = 0; entry.resetAt = now + 15 * 60 * 1000; } if (entry.count >= 8) return false; entry.count += 1; attempts.set(ip, entry); return true; }
function clearLoginAttempts(ip) { attempts.delete(ip); }
function dataConfig() { return { owner: env("DATA_REPO_OWNER"), repo: env("DATA_REPO_NAME"), path: process.env.DATA_FILE_PATH || "data/directory.json" }; }
function githubHeaders() { return { Authorization: "Bearer " + env("GITHUB_TOKEN"), Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" }; }
function dataUrl(config) { return "https://api.github.com/repos/" + config.owner + "/" + config.repo + "/contents/" + config.path.split("/").map(encodeURIComponent).join("/"); }
async function readData() { const response = await fetch(dataUrl(dataConfig()), { headers: githubHeaders(), cache: "no-store" }); if (!response.ok) throw new Error("GitHub read failed (" + response.status + ")"); const file = await response.json(); const content = Buffer.from(String(file.content || "").replace(/\n/g, ""), "base64").toString("utf8"); return { data: JSON.parse(content), sha: file.sha }; }
function validateData(data) {
  if (!data || data.schemaVersion !== 1 || !Array.isArray(data.groups) || !Array.isArray(data.people) || !Array.isArray(data.memberships) || !data.shiftTeams || !data.settings) return "Invalid directory document";
  const ids = new Set(); for (const person of data.people) { if (!person.id || !person.name || !person.phone || ids.has(person.id)) return "People must have unique IDs, names and phone numbers"; ids.add(person.id); }
  const groupIds = new Set(); for (const group of data.groups) { if (!group.id || !group.name || groupIds.has(group.id)) return "Groups must have unique IDs and names"; groupIds.add(group.id); }
  const membershipKeys = new Set(); for (const membership of data.memberships) { if (!ids.has(membership.personId) || !groupIds.has(membership.groupId)) return "Membership references an unknown person or group"; const key = membership.groupId + ":" + membership.personId; if (membershipKeys.has(key)) return "Duplicate group membership"; membershipKeys.add(key); }
  const assigned = new Set(); for (const team of ["A", "B", "C"]) { if (!Array.isArray(data.shiftTeams[team])) return "Each shift team must be an array"; for (const id of data.shiftTeams[team]) { if (!ids.has(id)) return "Shift team references an unknown person"; if (assigned.has(id)) return "A person cannot belong to multiple shift teams"; assigned.add(id); } }
  if (!data.settings.timezone || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.settings.shiftAnchorLocal || "") || !Number.isFinite(Number(data.settings.shiftDurationHours)) || Number(data.settings.shiftDurationHours) <= 0 || Number(data.settings.shiftDurationHours) > 24) return "Invalid shift settings";
  try { new Intl.DateTimeFormat("en-US", { timeZone: data.settings.timezone }).format(new Date()); } catch (_) { return "Invalid IANA timezone"; }
  return null;
}
async function writeData(data, expectedSha) {
  const validation = validateData(data); if (validation) { const error = new Error(validation); error.statusCode = 400; throw error; }
  const response = await fetch(dataUrl(dataConfig()), { method: "PUT", headers: githubHeaders(), body: JSON.stringify({ message: "Update personnel directory data", content: Buffer.from(JSON.stringify(data, null, 2) + "\n", "utf8").toString("base64"), sha: expectedSha }) });
  if (response.status === 409 || response.status === 422) { const error = new Error("Data changed since it was loaded. Reload before saving."); error.statusCode = 409; throw error; }
  if (!response.ok) throw new Error("GitHub write failed (" + response.status + ")");
  const result = await response.json(); return result.content.sha;
}
module.exports = { env, sendError, requireMethod, sessionCookie, clearSessionCookie, createSession, requireSession, checkOrigin, verifyPassword, allowLoginAttempt, clearLoginAttempts, readData, writeData };
