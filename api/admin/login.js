const { sendError, requireMethod, checkOrigin, verifyPassword, allowLoginAttempt, createSession, cookieOptions } = require("../../lib/server");

module.exports = async function handler(req, res) {
  if (!requireMethod(req, res, "POST") || !checkOrigin(req, res)) return;
  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  if (!allowLoginAttempt(ip)) return sendError(res, 429, "Too many login attempts. Try again later.");
  const password = req.body && req.body.password;
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!hash || typeof password !== "string" || !verifyPassword(password, hash)) {
    return sendError(res, 401, "نام کاربری یا رمز عبور صحیح نیست.");
  }
  res.setHeader("Set-Cookie", cookieOptions(8 * 60 * 60).replace("__Host-personnel_session=", "__Host-personnel_session=" + createSession()));
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({ authenticated: true });
};
