import React, { useEffect, useMemo, useState } from "react";

function localDateTimeToUtc(value, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value || "");
  if (!match) return NaN;
  const parts = match.slice(1).map(Number);
  const target = Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5] || 0);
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
    const offset = represented - guess;
    const next = target - offset;
    if (next === guess) break;
    guess = next;
  }
  return guess;
}

function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function currentTeam(data, now) {
  const settings = data.settings || {};
  const order = settings.teamOrder || ["A", "B", "C"];
  const anchor = localDateTimeToUtc(settings.shiftAnchorLocal, settings.timezone || "Asia/Tehran");
  const duration = Number(settings.shiftDurationHours || 12) * 60 * 60 * 1000;
  if (!Number.isFinite(anchor) || !Number.isFinite(duration) || duration <= 0 || !order.length) return null;
  const shiftNumber = Math.floor((now - anchor) / duration);
  return order[modulo(shiftNumber, order.length)];
}

export default function PersonnelList() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const [openGroups, setOpenGroups] = useState({});

  useEffect(function () {
    let alive = true;
    async function load() {
      try {
        const response = await fetch("/api/public");
        if (!response.ok) throw new Error("بارگذاری اطلاعات با خطا مواجه شد.");
        const payload = await response.json();
        if (alive) { setData(payload); setError(""); }
      } catch (_) {
        if (alive) setError("دریافت اطلاعات ممکن نشد. اتصال را بررسی و دوباره تلاش کنید.");
      }
    }
    load();
    const refresh = setInterval(load, 60000);
    const clock = setInterval(function () { setNow(Date.now()); }, 60000);
    return function () { alive = false; clearInterval(refresh); clearInterval(clock); };
  }, []);

  const peopleById = useMemo(function () {
    return new Map((data ? data.people : []).map(function (person) { return [person.id, person]; }));
  }, [data]);
  const activeTeam = data ? currentTeam(data, now) : null;
  const teamMembers = new Set(data && activeTeam ? (data.shiftTeams[activeTeam] || []) : []);

  if (error && !data) return <main className="public-shell" dir="rtl"><h1>اطلاعات تماس پرسنل ماشین‌آلات</h1><p className="error">{error}</p><button onClick={function () { window.location.reload(); }}>تلاش دوباره</button></main>;
  if (!data) return <main className="public-shell" dir="rtl"><h1>اطلاعات تماس پرسنل ماشین‌آلات</h1><p>در حال دریافت اطلاعات…</p></main>;

  return (
    <main className="public-shell" dir="rtl">
      <header className="public-header">
        <div><h1>اطلاعات تماس پرسنل ماشین‌آلات</h1><p>فهرست گروه‌ها و راه‌های ارتباطی</p></div>
        <a className="admin-link" href="/admin/login">ورود مدیر</a>
      </header>
      {error && <p className="inline-warning">{error} (آخرین اطلاعات دریافت‌شده نمایش داده می‌شود.)</p>}
      {data.groups.map(function (group) {
        const members = data.memberships.filter(function (membership) { return membership.groupId === group.id; })
          .sort(function (a, b) { return a.sortOrder - b.sortOrder; })
          .map(function (membership) { return peopleById.get(membership.personId); }).filter(Boolean);
        return (
          <section className="public-group" key={group.id}>
            <button className="public-group-title" onClick={function () { setOpenGroups(function (prev) { return { ...prev, [group.id]: !prev[group.id] }; }); }}>
              <span>{group.name}</span><span>{openGroups[group.id] ? "−" : "+"}</span>
            </button>
            {openGroups[group.id] && (
              <div className="public-group-body">
                {group.shiftTracking && <div className="current-shift">شیفت فعلی: <strong>تیم {activeTeam || "—"}</strong></div>}
                {members.map(function (person) {
                  const isOnShift = group.shiftTracking && activeTeam && teamMembers.has(person.id);
                  return <div className={"public-person" + (isOnShift ? " on-shift" : "")} key={person.id}>
                    <a className="person-phone" href={"tel:" + person.phone}>{person.phone}</a>
                    <span className="person-role">{person.role || ""}</span>
                    <span className="person-name">{person.name}</span>
                  </div>;
                })}
              </div>
            )}
          </section>
        );
      })}
      <footer className="public-footer">گروه ماشین‌آلات</footer>
    </main>
  );
}
