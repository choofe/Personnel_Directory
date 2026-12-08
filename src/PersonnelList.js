import React, { useEffect, useMemo, useState } from "react";

import { currentTeam } from "./shiftUtils";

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
          .map(function (membership) { const person = peopleById.get(membership.personId); return person ? Object.assign({}, person, { role: membership.role === undefined ? person.role : membership.role }) : null; }).filter(Boolean);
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
