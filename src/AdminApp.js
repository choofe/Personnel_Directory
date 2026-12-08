import React, { useEffect, useMemo, useState } from "react";
import "./admin.css";

const emptyPerson = { id: "", name: "", role: "", phone: "", isActive: true, groupIds: [], groupRoles: {}, shiftTeam: "" };
const clone = function (value) { return JSON.parse(JSON.stringify(value)); };
const makeId = function () {
  return "person-" + (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
};

async function api(path, options) {
  const response = await fetch(path, Object.assign({ credentials: "same-origin" }, options || {}));
  let payload = {};
  try { payload = await response.json(); } catch (_) {}
  if (!response.ok) {
    const error = new Error(payload.error || "درخواست ناموفق بود.");
    error.status = response.status;
    throw error;
  }
  return payload;
}

export default function AdminApp() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [data, setData] = useState(null);
  const [revision, setRevision] = useState("");
  const [tab, setTab] = useState("people");
  const [query, setQuery] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [personDraft, setPersonDraft] = useState(null);
  const [groupDraft, setGroupDraft] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadData() {
    const result = await api("/api/admin/data");
    setData(result.data);
    setRevision(result.revision);
  }

  useEffect(function () {
    let alive = true;
    api("/api/admin/session").then(function () {
      if (!alive) return;
      setAuthenticated(true);
      return loadData();
    }).catch(function () {
      if (alive) setAuthenticated(false);
    }).finally(function () { if (alive) setChecking(false); });
    return function () { alive = false; };
  }, []);

  async function login(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: password }) });
      setAuthenticated(true);
      setPassword("");
      await loadData();
    } catch (e) { setError(e.message); }
  }

  async function logout() {
    try { await api("/api/admin/logout", { method: "POST" }); } catch (_) {}
    setAuthenticated(false);
    setData(null);
  }

  function updateData(mutator) {
    setData(function (current) {
      const next = clone(current);
      mutator(next);
      return next;
    });
    setMessage("");
    setError("");
  }

  async function saveAll() {
    if (!data) return;
	console.log("SETTINGS BEFORE SAVE:", JSON.stringify(data.settings));
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await api("/api/admin/data", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: data, revision: revision })
      });
      setRevision(result.revision);
      setMessage("تغییرات با موفقیت ذخیره شد.");
      await loadData();
    } catch (e) {
      setError(e.status === 409 ? "نسخه داده در مخزن تغییر کرده است. اطلاعات را دوباره بارگذاری کنید؛ تغییرات محلی ذخیره نشده‌اند." : e.message);
    } finally { setSaving(false); }
  }

  async function reloadData() {
    try { await loadData(); setMessage("آخرین نسخه اطلاعات بارگذاری شد."); setError(""); }
    catch (e) { setError(e.message); }
  }

  function openPerson(person) {
    const personMemberships = data.memberships.filter(function (m) { return m.personId === person.id; });
    const memberships = personMemberships.map(function (m) { return m.groupId; });
    const groupRoles = Object.fromEntries(personMemberships.map(function (m) { return [m.groupId, m.role === undefined ? person.role : m.role]; }));
    const shiftTeam = ["A", "B", "C"].find(function (team) { return data.shiftTeams[team].includes(person.id); }) || "";
    setPersonDraft(Object.assign({}, person, { groupIds: memberships, groupRoles: groupRoles, shiftTeam: shiftTeam }));
  }

  function savePerson(event) {
    event.preventDefault();
    const draft = personDraft;
    if (!draft || !draft.name.trim() || !draft.phone.trim()) return;
    const personId = draft.id || makeId();
    updateData(function (next) {
      const exists = next.people.some(function (p) { return p.id === personId; });
      const previous = next.people.find(function (p) { return p.id === personId; });
      const person = { id: personId, name: draft.name.trim(), role: draft.role.trim(), phone: draft.phone.trim(), isActive: Boolean(draft.isActive), sortOrder: exists ? (previous.sortOrder || 0) : next.people.length };
      if (exists) next.people = next.people.map(function (p) { return p.id === person.id ? person : p; });
      else next.people.push(person);
      next.memberships = next.memberships.filter(function (m) { return m.personId !== person.id; });
      draft.groupIds.forEach(function (groupId) {
        const currentCount = next.memberships.filter(function (m) { return m.groupId === groupId; }).length;
        next.memberships.push({ groupId: groupId, personId: person.id, role: Object.prototype.hasOwnProperty.call(draft.groupRoles, groupId) ? draft.groupRoles[groupId] : draft.role, sortOrder: currentCount });
      });
      ["A", "B", "C"].forEach(function (team) {
        next.shiftTeams[team] = next.shiftTeams[team].filter(function (id) { return id !== person.id; });
      });
      if (draft.shiftTeam) next.shiftTeams[draft.shiftTeam].push(person.id);
    });
    setPersonDraft(null);
  }

  function toggleActive(person) {
    updateData(function (next) {
      next.people = next.people.map(function (p) { return p.id === person.id ? Object.assign({}, p, { isActive: !p.isActive }) : p; });
    });
  }

  function saveGroup(event) {
    event.preventDefault();
    if (!groupDraft || !groupDraft.name.trim()) return;
    updateData(function (next) {
      if (groupDraft.id) {
        next.groups = next.groups.map(function (g) { return g.id === groupDraft.id ? Object.assign({}, g, { name: groupDraft.name.trim(), shiftTracking: groupDraft.shiftTracking }) : g; });
      } else {
        const id = "group-" + Date.now().toString(36);
        next.groups.push({ id: id, name: groupDraft.name.trim(), shiftTracking: groupDraft.shiftTracking, sortOrder: next.groups.length });
      }
    });
    setGroupDraft(null);
  }

  function deleteGroup(group) {
    const used = data.memberships.some(function (m) { return m.groupId === group.id; });
    if (used) { setError("ابتدا عضویت‌های این گروه را به گروه دیگری منتقل یا حذف کنید."); return; }
    updateData(function (next) { next.groups = next.groups.filter(function (g) { return g.id !== group.id; }); });
  }

  const people = useMemo(function () {
    if (!data) return [];
    return data.people.filter(function (person) {
      const visibleStatus = showInactive || person.isActive !== false;
      const text = (person.name + " " + person.role + " " + person.phone).toLowerCase();
      return visibleStatus && text.includes(query.toLowerCase());
    });
  }, [data, query, showInactive]);

  if (checking) return <main className="admin-login" dir="rtl"><p>در حال بررسی نشست مدیریتی…</p></main>;

  if (!authenticated) return (
    <main className="admin-login" dir="rtl">
      <form className="login-card" onSubmit={login}>
        <div className="login-mark">م</div>
        <h1>ورود مدیریت</h1>
        <p>سامانه اطلاعات پرسنل گروه ماشین‌آلات</p>
        <label>رمز عبور مدیر<input type="password" autoComplete="current-password" value={password} onChange={function (e) { setPassword(e.target.value); }} required /></label>
        {error && <div className="admin-error">{error}</div>}
        <button className="admin-primary" type="submit">ورود به پنل</button>
        <a href="/">بازگشت به فهرست عمومی</a>
      </form>
    </main>
  );

  if (!data) return <main className="admin-login" dir="rtl"><p>{error || "بارگذاری اطلاعات…"} </p><button className="admin-primary" onClick={reloadData}>تلاش دوباره</button></main>;

  return (
    <main className="admin-shell" dir="rtl">
      <header className="admin-top">
        <div><b>مدیریت نیروی انسانی</b><span>گروه ماشین‌آلات</span></div>
        <div className="admin-top-actions"><a href="/">نمای عمومی</a><button onClick={logout}>خروج</button></div>
      </header>
      <div className="admin-layout">
        <nav className="admin-nav">
          <button className={tab === "people" ? "selected" : ""} onClick={function () { setTab("people"); }}>کارکنان</button>
          <button className={tab === "groups" ? "selected" : ""} onClick={function () { setTab("groups"); }}>گروه‌ها</button>
          <button className={tab === "shifts" ? "selected" : ""} onClick={function () { setTab("shifts"); }}>تنظیمات شیفت</button>
        </nav>
        <section className="admin-content">
          <div className="admin-page-heading">
            <div><small>داشبورد مدیریتی</small><h1>{tab === "people" ? "مدیریت کارکنان" : tab === "groups" ? "مدیریت گروه‌ها" : "تنظیم چرخه شیفت"}</h1></div>
            <div className="admin-save-actions"><button className="admin-secondary" onClick={reloadData}>بارگذاری مجدد</button><button className="admin-primary" disabled={saving} onClick={saveAll}>{saving ? "در حال ذخیره…" : "ذخیره تغییرات"}</button></div>
          </div>
          {message && <div className="admin-success">{message}</div>}
          {error && <div className="admin-error">{error}</div>}
          {tab === "people" && <section className="admin-panel">
            <div className="admin-panel-head"><div><h2>فهرست کارکنان</h2><p>{data.people.length} نفر ثبت‌شده · {data.people.filter(function (p) { return p.isActive !== false; }).length} نفر فعال</p></div><button className="admin-primary" onClick={function () { setPersonDraft(Object.assign({}, emptyPerson)); }}>افزودن فرد</button></div>
            <div className="admin-filters"><input placeholder="جست‌وجوی نام، سمت یا تلفن" value={query} onChange={function (e) { setQuery(e.target.value); }} /><label><input type="checkbox" checked={showInactive} onChange={function (e) { setShowInactive(e.target.checked); }} /> نمایش افراد غیرفعال</label></div>
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>نام</th><th>سمت / کد</th><th>تلفن</th><th>گروه‌ها</th><th>تیم شیفت</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>
              {people.map(function (person) {
                const groupNames = data.memberships.filter(function (m) { return m.personId === person.id; }).map(function (m) { const g = data.groups.find(function (x) { return x.id === m.groupId; }); return g ? g.name + (m.role ? " (" + m.role + ")" : "") : ""; }).filter(Boolean).join("، ");
                const team = ["A", "B", "C"].find(function (t) { return data.shiftTeams[t].includes(person.id); }) || "—";
                return <tr key={person.id}><td>{person.name}</td><td>{person.role}</td><td dir="ltr">{person.phone}</td><td>{groupNames || "—"}</td><td>{team}</td><td><span className={person.isActive === false ? "status-off" : "status-on"}>{person.isActive === false ? "غیرفعال" : "فعال"}</span></td><td><button className="table-action" onClick={function () { openPerson(person); }}>ویرایش</button><button className="table-action" onClick={function () { toggleActive(person); }}>{person.isActive === false ? "فعال‌سازی" : "غیرفعال‌سازی"}</button></td></tr>;
              })}
              {people.length === 0 && <tr><td colSpan="7">موردی پیدا نشد.</td></tr>}
            </tbody></table></div>
          </section>}
          {tab === "groups" && <section className="admin-panel">
            <div className="admin-panel-head"><div><h2>گروه‌های سازمانی</h2><p>تعریف گروه و تعیین گروه‌های مشمول نمایش وضعیت شیفت</p></div><button className="admin-primary" onClick={function () { setGroupDraft({ id: "", name: "", shiftTracking: false }); }}>افزودن گروه</button></div>
            <div className="group-admin-list">{data.groups.slice().sort(function (a,b) { return a.sortOrder-b.sortOrder; }).map(function (group) {
              const count = data.memberships.filter(function (m) { return m.groupId === group.id; }).length;
              return <div className="group-admin-row" key={group.id}><div><b>{group.name}</b><small>{count} عضویت · {group.shiftTracking ? "نمایش شیفت فعال" : "بدون ردیابی شیفت"}</small></div><button className="table-action" onClick={function () { setGroupDraft({ id: group.id, name: group.name, shiftTracking: Boolean(group.shiftTracking) }); }}>ویرایش</button><button className="table-action danger" onClick={function () { deleteGroup(group); }}>حذف</button></div>;
            })}</div>
          </section>}
          {tab === "shifts" && <section className="admin-panel">
            <div className="admin-panel-head"><div><h2>چرخه زمانی</h2><p>مبدأ، منطقه زمانی و مدت هر شیفت</p></div></div>
            <div className="settings-grid">
              <label>منطقه زمانی (IANA)<input value={data.settings.timezone} onChange={function (e) { updateData(function (next) { next.settings.timezone = e.target.value; }); }} placeholder="Asia/Tehran" /></label>
              <label>شروع اولین شیفت تیم A<input type="datetime-local" value={data.settings.shiftAnchorLocal} onChange={function (e) { updateData(function (next) { next.settings.shiftAnchorLocal = e.target.value; }); }} /></label>
              <label>مدت هر شیفت به ساعت<input type="number" min="1" max="24" step="1" value={data.settings.shiftDurationHours} onChange={function (e) { updateData(function (next) { next.settings.shiftDurationHours = Number(e.target.value); }); }} /></label>
            </div>
            <div className="shift-admin-cards">{["A", "B", "C"].map(function (team) {
              return <div key={team}><b>تیم {team}</b><strong>{data.shiftTeams[team].length} نفر</strong><small>اعضای تیم از طریق ویرایش هر فرد تعیین می‌شوند.</small></div>;
            })}</div>
            <p className="admin-hint">مبدأ فعلی بر اساس منطقه زمانی انتخاب‌شده تفسیر می‌شود. در حال حاضر مقدار منطقه زمانی اولیه Asia/Tehran است.</p>
          </section>}
          <footer className="admin-footer">اطلاعات در مخزن خصوصی ذخیره می‌شود؛ هر ذخیره یک commit مستقل ایجاد می‌کند.</footer>
        </section>
      </div>
      {personDraft && <div className="admin-modal-backdrop"><form className="admin-modal" onSubmit={savePerson}>
        <div className="modal-title"><h2>{personDraft.id ? "ویرایش اطلاعات فرد" : "افزودن فرد جدید"}</h2><button type="button" onClick={function () { setPersonDraft(null); }}>×</button></div>
        <label>نام و نام خانوادگی<input required value={personDraft.name} onChange={function (e) { setPersonDraft(Object.assign({}, personDraft, { name: e.target.value })); }} /></label>
        <div className="modal-fields"><label>عنوان پیش‌فرض / کد پرسنلی<input value={personDraft.role} onChange={function (e) { setPersonDraft(Object.assign({}, personDraft, { role: e.target.value })); }} /></label><label>شماره تماس<input required dir="ltr" value={personDraft.phone} onChange={function (e) { setPersonDraft(Object.assign({}, personDraft, { phone: e.target.value })); }} /></label></div>
        <label>عضویت در گروه‌ها</label><div className="group-checkboxes">{data.groups.map(function (group) { return <label key={group.id}><input type="checkbox" checked={personDraft.groupIds.includes(group.id)} onChange={function (e) { const next = e.target.checked ? personDraft.groupIds.concat([group.id]) : personDraft.groupIds.filter(function (id) { return id !== group.id; }); setPersonDraft(Object.assign({}, personDraft, { groupIds: next })); }} />{group.name}</label>; })}</div>
        <div className="group-role-fields">{data.groups.filter(function (group) { return personDraft.groupIds.includes(group.id); }).map(function (group) { return <label key={group.id}>عنوان در {group.name}<input value={Object.prototype.hasOwnProperty.call(personDraft.groupRoles, group.id) ? personDraft.groupRoles[group.id] : personDraft.role} onChange={function (e) { setPersonDraft(Object.assign({}, personDraft, { groupRoles: Object.assign({}, personDraft.groupRoles, { [group.id]: e.target.value }) })); }} /></label>; })}</div>
        <label>تیم شیفت<select value={personDraft.shiftTeam} onChange={function (e) { setPersonDraft(Object.assign({}, personDraft, { shiftTeam: e.target.value })); }}><option value="">بدون تیم شیفت</option><option value="A">تیم A</option><option value="B">تیم B</option><option value="C">تیم C</option></select></label>
        <label className="active-checkbox"><input type="checkbox" checked={personDraft.isActive} onChange={function (e) { setPersonDraft(Object.assign({}, personDraft, { isActive: e.target.checked })); }} /> فرد فعال است</label>
        <div className="modal-buttons"><button type="button" className="admin-secondary" onClick={function () { setPersonDraft(null); }}>انصراف</button><button type="submit" className="admin-primary">ثبت در تغییرات</button></div>
      </form></div>}
      {groupDraft && <div className="admin-modal-backdrop"><form className="admin-modal compact" onSubmit={saveGroup}>
        <div className="modal-title"><h2>{groupDraft.id ? "ویرایش گروه" : "افزودن گروه"}</h2><button type="button" onClick={function () { setGroupDraft(null); }}>×</button></div>
        <label>نام گروه<input required value={groupDraft.name} onChange={function (e) { setGroupDraft(Object.assign({}, groupDraft, { name: e.target.value })); }} /></label>
        <label className="active-checkbox"><input type="checkbox" checked={groupDraft.shiftTracking} onChange={function (e) { setGroupDraft(Object.assign({}, groupDraft, { shiftTracking: e.target.checked })); }} /> نمایش وضعیت شیفت در این گروه</label>
        <div className="modal-buttons"><button type="button" className="admin-secondary" onClick={function () { setGroupDraft(null); }}>انصراف</button><button type="submit" className="admin-primary">ثبت در تغییرات</button></div>
      </form></div>}
    </main>
  );
}
