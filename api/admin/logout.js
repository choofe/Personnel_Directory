const { sendError, requireMethod, checkOrigin, clearSessionCookie } = require("../../lib/server");
module.exports = async function handler(req, res) {
  if (!requireMethod(req, res, "POST") || !checkOrigin(req, res)) return;
  res.setHeader("Set-Cookie", clearSessionCookie());
  return res.status(200).json({ authenticated: false });
};
