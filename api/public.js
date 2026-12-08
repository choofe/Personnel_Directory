const { sendError, requireMethod, readData } = require("../lib/server");

module.exports = async function handler(req, res) {
  if (!requireMethod(req, res, "GET")) return;
  try {
    const result = await readData();
    const data = result.data;
    const people = data.people.filter(function (person) { return person.isActive !== false; });
    const ids = new Set(people.map(function (person) { return person.id; }));
    const publicData = {
      schemaVersion: data.schemaVersion,
      settings: data.settings,
      groups: data.groups,
      people: people,
      memberships: data.memberships.filter(function (membership) { return ids.has(membership.personId); }),
      shiftTeams: Object.fromEntries(Object.entries(data.shiftTeams).map(function (entry) {
        return [entry[0], entry[1].filter(function (id) { return ids.has(id); })];
      }))
    };
    res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=30");
    return res.status(200).json(publicData);
  } catch (error) {
    return sendError(res, 503, "Directory is temporarily unavailable");
  }
};
