import React, { useMemo, useState } from "react";
import "./dashboard.css";

const initialPeople = [
  { id: 1, name: "نمونه کارمند اول", code: "1001", phone: "09xxxxxxxxx", group: "پله‌برقی", shift: "A", title: "تکنسین", active: true },
  { id: 2, name: "نمونه کارمند دوم", code: "1002", phone: "09xxxxxxxxx", group: "پله‌برقی", shift: "B", title: "تکنسین", active: true },
  { id: 3, name: "نمونه کارمند سوم", code: "1003", phone: "09xxxxxxxxx", group: "آسانسور", shift: "A", title: "تکنسین", active: true },
  { id: 4, name: "نمونه کارمند چهارم", code: "1004", phone: "09xxxxxxxxx", group: "درب‌ها", shift: "—", title: "کارشناس", active: true },
  { id: 5, name: "نمونه کارمند پنجم", code: "1005", phone: "09xxxxxxxxx", group: "مرکز تعمیرات", shift: "—", title: "تکنسین", active: false },
  { id: 6, name: "نمونه کارمند ششم", code: "1006", phone: "09xxxxxxxxx", group: "تعمیرات خودرو", shift: "—", title: "تکنسین", active: true },
];
const groups = ["همه گروه‌ها", "کارشناسان", "پله‌برقی", "آسانسور", "اسپایدر لیفت", "درب‌ها", "مرکز تعمیرات", "تعمیرات خودرو", "اداری", "مدیریت"];
const emptyForm = { name: "", code: "", phone: "", group: "پله‌برقی", shift: "—", title: "تکنسین" };

export default function AdminDashboard() {
  const [people, setPeople] = useState(initialPeople);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("همه گروه‌ها");
  const [tab, setTab] = useState("people");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [showInactive, setShowInactive] = useState(false);

  const active = people.filter(p => p.active);
  const visible = useMemo(() => people.filter(p =>
    (showInactive || p.active) &&
    (group === "همه گروه‌ها" || p.group === group) &&
    (p.name + p.code + p.phone).toLowerCase().includes(query.toLowerCase())
  ), [people, group, query, showInactive]);

  const openNew = () => { setEditing(null); setForm(emptyForm); setModal(true); };
  const openEdit = p => { setEditing(p.id); setForm({ name:p.name, code:p.code, phone:p.phone, group:p.group, shift:p.shift, title:p.title }); setModal(true); };
  const save = e => {
    e.preventDefault();
    if (editing) setPeople(prev => prev.map(p => p.id === editing ? { ...p, ...form } : p));
    else setPeople(prev => [{ ...form, id: Math.max(0, ...prev.map(p => p.id)) + 1, active: true }, ...prev]);
    setModal(false);
  };
  const toggleActive = id => setPeople(prev => prev.map(p => p.id === id ? { ...p, active: !p.active } : p));

  return <div className="admin-shell" dir="rtl">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">م</div><div><b>مدیریت نیروی انسانی</b><small>گروه ماشین‌آلات</small></div></div>
      <div className="side-label">مدیریت</div>
      <button className={tab === "people" ? "nav-item selected" : "nav-item"} onClick={() => setTab("people")}><span>▦</span> کارکنان</button>
      <button className={tab === "shifts" ? "nav-item selected" : "nav-item"} onClick={() => setTab("shifts")}><span>◷</span> شیفت‌ها</button>
      <button className={tab === "groups" ? "nav-item selected" : "nav-item"} onClick={() => setTab("groups")}><span>◫</span> گروه‌ها و سمت‌ها</button>
      <div className="sidebar-bottom"><div className="avatar">م</div><div><b>مدیر سامانه</b><small>دسترسی مدیریتی</small></div><span className="dots">•••</span></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div><span className="crumb">گروه ماشین‌آلات</span><span className="slash">/</span><b>{tab === "people" ? "فهرست کارکنان" : tab === "shifts" ? "مدیریت شیفت‌ها" : "گروه‌ها و سمت‌ها"}</b></div><div className="top-actions"><span className="status-dot"></span><span>نسخه نمایشی</span><div className="top-avatar">م</div></div></header>
      <section className="content">
        <div className="page-heading"><div><div className="eyebrow">داشبورد مدیریتی</div><h1>{tab === "people" ? "مدیریت کارکنان" : tab === "shifts" ? "مدیریت شیفت‌ها" : "گروه‌ها و سمت‌ها"}</h1><p>اطلاعات و ساختار نیروی انسانی گروه ماشین‌آلات</p></div><button className="primary-btn" onClick={openNew}>＋ افزودن نیروی جدید</button></div>
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-icon blue">♙</div><div><small>کل کارکنان ثبت‌شده</small><strong>{people.length}</strong><em>نفر</em></div></div>
          <div className="stat-card"><div className="stat-icon green">✓</div><div><small>نیروی فعال</small><strong>{active.length}</strong><em>نفر</em></div></div>
          <div className="stat-card"><div className="stat-icon violet">▦</div><div><small>گروه‌های سازمانی</small><strong>{groups.length - 1}</strong><em>گروه</em></div></div>
          <div className="stat-card"><div className="stat-icon amber">◷</div><div><small>تیم‌های شیفت</small><strong>۳</strong><em>تیم A / B / C</em></div></div>
        </div>
        {tab === "people" ? <section className="panel">
          <div className="panel-heading"><div><h2>فهرست کارکنان</h2><p>مشاهده، جست‌وجو و ویرایش اطلاعات پرسنلی</p></div><button className="outline-btn" onClick={() => setShowInactive(v => !v)}>{showInactive ? "پنهان‌کردن غیرفعال‌ها" : "نمایش غیرفعال‌ها"}</button></div>
          <div className="filters"><div className="search-box"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="جست‌وجوی نام، کد پرسنلی یا تلفن..." /></div><select value={group} onChange={e => setGroup(e.target.value)}>{groups.map(g => <option key={g}>{g}</option>)}</select><span className="result-count">{visible.length} نفر</span></div>
          <div className="table-wrap"><table><thead><tr><th>نام و نام خانوادگی</th><th>کد پرسنلی</th><th>شماره تماس</th><th>گروه</th><th>شیفت</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>
            {visible.map(p => <tr key={p.id}><td><div className="person-cell"><div className="person-avatar">{p.name.slice(0,1)}</div><div><b>{p.name}</b><small>{p.title}</small></div></div></td><td className="latin">{p.code}</td><td className="latin">{p.phone}</td><td><span className="group-chip">{p.group}</span></td><td>{p.shift === "—" ? "—" : <span className={"shift-chip shift-" + p.shift}>{p.shift}</span>}</td><td><span className={p.active ? "active-pill" : "inactive-pill"}>{p.active ? "فعال" : "غیرفعال"}</span></td><td><div className="row-actions"><button title="ویرایش" onClick={() => openEdit(p)}>✎</button><button title={p.active ? "غیرفعال‌سازی" : "فعال‌سازی"} onClick={() => toggleActive(p.id)}>{p.active ? "⊖" : "＋"}</button></div></td></tr>)}
            {visible.length === 0 && <tr><td colSpan="7" className="empty-state">موردی با این مشخصات پیدا نشد.</td></tr>}
          </tbody></table></div>
          <div className="table-foot">اطلاعات این صفحه نمونه است و هنوز به پایگاه داده متصل نیست.</div>
        </section> : tab === "shifts" ? <section className="panel"><div className="panel-heading"><div><h2>توزیع نیرو در تیم‌های شیفت</h2><p>نمای کلی تخصیص افراد به شیفت‌های چرخشی</p></div></div><div className="shift-cards">{["A","B","C"].map(s => <div className="shift-card" key={s}><div className={"shift-letter shift-" + s}>{s}</div><h3>تیم شیفت {s}</h3><strong>{people.filter(p => p.active && p.shift === s).length} <small>نفر نمونه</small></strong><p>چرخه کاری ۱۲ ساعته</p><button className="outline-btn" onClick={() => {setGroup("همه گروه‌ها");setTab("people");setQuery("");}}>مشاهده کارکنان</button></div>)}</div><div className="notice">زمان‌بندی واقعی شیفت‌ها، تاریخ شروع و سوابق جابه‌جایی هنوز پیاده‌سازی نشده است.</div></section> : <section className="panel"><div className="panel-heading"><div><h2>گروه‌های سازمانی</h2><p>گروه‌های تعریف‌شده در ساختار فعلی</p></div></div><div className="group-grid">{groups.slice(1).map(g => <div className="group-tile" key={g}><span>◫</span><b>{g}</b><small>{people.filter(p => p.group === g && p.active).length} نیروی فعال نمونه</small></div>)}</div><div className="notice">تعریف، تغییر نام و مدیریت عضویت گروه‌ها در مرحله بعد اضافه می‌شود.</div></section>}
        <footer>سامانه مدیریت نیروی انسانی · گروه ماشین‌آلات</footer>
      </section>
    </main>
    {modal && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget) setModal(false);}}><form className="edit-modal" onSubmit={save}><div className="modal-head"><div><h2>{editing ? "ویرایش اطلاعات پرسنل" : "افزودن نیروی جدید"}</h2><p>اطلاعات پایه را وارد کنید.</p></div><button type="button" onClick={() => setModal(false)}>×</button></div><label>نام و نام خانوادگی<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} /></label><div className="form-row"><label>کد پرسنلی<input value={form.code} onChange={e => setForm({...form,code:e.target.value})} /></label><label>شماره تماس<input dir="ltr" value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} /></label></div><div className="form-row"><label>گروه<select value={form.group} onChange={e => setForm({...form,group:e.target.value})}>{groups.slice(1).map(g => <option key={g}>{g}</option>)}</select></label><label>شیفت<select value={form.shift} onChange={e => setForm({...form,shift:e.target.value})}>{["—","A","B","C"].map(s => <option key={s}>{s}</option>)}</select></label></div><label>عنوان شغلی<input value={form.title} onChange={e => setForm({...form,title:e.target.value})} /></label><div className="modal-actions"><button type="button" className="outline-btn" onClick={() => setModal(false)}>انصراف</button><button className="primary-btn" type="submit">ذخیره اطلاعات</button></div></form></div>}
  </div>;
}
