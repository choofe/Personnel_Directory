import { currentTeam, localDateTimeToUtc, modulo } from "./shiftUtils";

const anchor = Date.parse("2025-03-03T16:30:00.000Z");
const data = {
  settings: {
    timezone: "Asia/Tehran",
    shiftAnchorLocal: "2025-03-03T20:00",
    shiftDurationHours: 12,
    teamOrder: ["A", "B", "C"]
  }
};

test("converts the configured Tehran local anchor to the correct UTC instant", function () {
  expect(localDateTimeToUtc("2025-03-03T20:00", "Asia/Tehran")).toBe(anchor);
});

test("rotates teams every twelve hours in A-B-C order", function () {
  expect(currentTeam(data, anchor)).toBe("A");
  expect(currentTeam(data, anchor + 12 * 60 * 60 * 1000)).toBe("B");
  expect(currentTeam(data, anchor + 24 * 60 * 60 * 1000)).toBe("C");
  expect(currentTeam(data, anchor + 36 * 60 * 60 * 1000)).toBe("A");
});

test("uses positive modulo for timestamps before the anchor", function () {
  expect(currentTeam(data, anchor - 60 * 60 * 1000)).toBe("C");
  expect(modulo(-1, 3)).toBe(2);
});

test("returns null for an invalid timezone or anchor", function () {
  expect(Number.isNaN(localDateTimeToUtc("2025-03-03T20:00", "Not/A_Zone"))).toBe(true);
  expect(currentTeam({ settings: { timezone: "Not/A_Zone", shiftAnchorLocal: "2025-03-03T20:00", shiftDurationHours: 12 } }, anchor)).toBe(null);
});
