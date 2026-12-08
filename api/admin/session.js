const { sendError, requireMethod, requireSession } = require("../../lib/server");

module.exports = async function handler(req, res) {
  if (!requireMethod(req, res, "GET")) return;
  res.setHeader("Cache-Control", "no-store");
  if (!requireSession(req, res)) return;
  return res.status(200).json({ authenticated: true });
};
