const { sendError, requireMethod, requireSession, checkOrigin, readData, writeData } = require("../../lib/server");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    if (!requireSession(req, res)) return;
    try {
      const result = await readData();
      return res.status(200).json({ data: result.data, revision: result.sha });
    } catch (_) {
      return sendError(res, 503, "Could not load directory data");
    }
  }
  if (req.method === "PUT") {
    if (!requireSession(req, res) || !checkOrigin(req, res)) return;
    const body = req.body || {};
    if (!body.data || typeof body.revision !== "string") return sendError(res, 400, "Missing data or revision");
    try {
      body.data.updatedAt = new Date().toISOString();
      const revision = await writeData(body.data, body.revision);
      return res.status(200).json({ saved: true, revision: revision, updatedAt: body.data.updatedAt });
    } catch (error) {
      return sendError(res, error.statusCode || 503, error.statusCode === 409 ? error.message : (error.statusCode === 400 ? error.message : "Could not save directory data"));
    }
  }
  res.setHeader("Allow", "GET, PUT");
  return sendError(res, 405, "Method not allowed");
};
