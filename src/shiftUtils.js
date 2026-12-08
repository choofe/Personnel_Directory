export function localDateTimeToUtc(value, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value || "");
  if (!match) return NaN;
  const parts = match.slice(1).map(Number);
  const target = Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5] || 0);
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    });
    let guess = target;
    for (let i = 0; i < 3; i += 1) {
      const p = {};
      formatter.formatToParts(new Date(guess)).forEach(function (part) {
        if (part.type !== "literal") p[part.type] = Number(part.value);
      });
      const represented = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      const next = target - (represented - guess);
      if (next === guess) break;
      guess = next;
    }
    return guess;
  } catch (_) { return NaN; }
}
export function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}
export function currentTeam(data, now) {
  const settings = data.settings || {};
  const order = settings.teamOrder || ["A", "B", "C"];
  const anchor = localDateTimeToUtc(settings.shiftAnchorLocal, settings.timezone || "Asia/Tehran");
  const duration = Number(settings.shiftDurationHours || 12) * 60 * 60 * 1000;
  if (!Number.isFinite(anchor) || !Number.isFinite(duration) || duration <= 0 || !order.length) return null;
  const shiftNumber = Math.floor(((now === undefined ? Date.now() : now) - anchor) / duration);
  return order[modulo(shiftNumber, order.length)];
}
