const { sendError, requireMethod, checkOrigin } = require("../../lib/server");

module.exports = async function handler(req, res) {
  if (!requireMethod(req, res, "POST") || !checkOrigin(req, res)) return;
  res.setHeader("Set-Cookie", "__Host-personnel_session=; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=0");
  return res.status(200).json({ authenticated: false });
};
