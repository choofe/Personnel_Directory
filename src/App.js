import React from "react";
import PersonnelList from "./PersonnelList";
import AdminApp from "./AdminApp";

export default function App() {
  const isAdmin = window.location.pathname.startsWith("/admin");
  return isAdmin ? <AdminApp /> : <PersonnelList />;
}
