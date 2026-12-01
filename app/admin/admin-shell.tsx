"use client";
import { useCopy } from '@/i18n/client';


import {LanguageSwitcher} from "@/app/language-switcher";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CliqoLogo, CliqoSymbol } from "@/app/cliqo-logo";
import { signOut } from "@/app/auth/signout-actions";
import type { StaffRole } from "@/lib/admin";

const links = [
  { href: "/cliqo-control", title: "نظرة عامة", icon: "◈" },
  { href: "/cliqo-control/orders", title: "الطلبات", icon: "▤" },
  { href: "/cliqo-control/products", title: "المنتجات", icon: "◫" },
  { href: "/cliqo-control/inventory", title: "المخزون", icon: "▦" },
  { href: "/cliqo-control/customers", title: "العملاء", icon: "♙" },
  { href: "/cliqo-control/email", title: "Email", icon: "✉" },
  { href: "/cliqo-control/policies", title: "السياسات وشروط البيع", icon: "§" },
  { href: "/cliqo-control/settings", title: "جاهزية البيع", icon: "◉" },
  { href: "/cliqo-control/security", title: "الأمان والأجهزة الموثوقة", icon: "⌑" },
];
const roleLabels: Record<StaffRole, string> = {
  owner: "مالك المشروع", admin: "مدير", operations: "إدارة الطلبات",
  fulfillment: "التجهيز", support: "الدعم",
};

export function AdminShell({ children, staffName, staffRole }: { children: React.ReactNode; staffName: string; staffRole: StaffRole }) {
  const tr = useCopy();
  const [menuOpen, setMenuOpen] = useState(false);

  const path = usePathname();
  const ownerOnlyLinks = ["/cliqo-control/settings", "/cliqo-control/policies", "/cliqo-control/products", "/cliqo-control/email"];
  const ownerAdminLinks = ["/cliqo-control/inventory"];
  const visibleLinks = links.filter((link) => link.href === "/cliqo-control" || link.href === "/cliqo-control/orders" || link.href === "/cliqo-control/security" || (link.href === "/cliqo-control/customers" ? staffRole !== "fulfillment" : ownerOnlyLinks.includes(link.href) ? staffRole === "owner" : ownerAdminLinks.includes(link.href) ? staffRole === "owner" || staffRole === "admin" : staffRole !== "support"));
  const activeLink = links.find((link) => link.href === path || (link.href !== "/cliqo-control" && path.startsWith(`${link.href}/`)));
  return <div className={`ops-layout${menuOpen ? " ops-menu-open" : ""}`} >
    <aside className="ops-sidebar">
      <Link href="/" className="ops-brand" aria-label={tr("CliQo الرئيسية")}><span className="ops-brand-lockup"><CliqoLogo width={126} /><small>{tr("لوحة إدارة المشروع")}</small></span></Link>
      <button className="ops-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="ops-navigation" onClick={() => setMenuOpen((open) => !open)}>{tr(menuOpen ? "إغلاق القائمة" : "قائمة الإدارة")} <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span></button>
      <nav id="ops-navigation" aria-label={tr("إدارة المتجر")}>{visibleLinks.map((link) => <Link key={link.href} href={link.href} aria-current={activeLink?.href === link.href ? "page" : undefined} className={activeLink?.href === link.href ? "active" : ""} onClick={() => setMenuOpen(false)}><span className="nav-icon" aria-hidden="true">{link.icon}</span>{tr(link.title)}</Link>)}</nav>
      <div className="sidebar-bottom"><span className="ops-avatar"><CliqoSymbol size={34} decorative className="cliqo-symbol" /></span><span>{staffName || tr("مالك CliQo")}<small>{tr(roleLabels[staffRole])}</small></span></div>
    </aside>
    <main className="ops-main"><header className="ops-topbar"><div><strong>{tr(activeLink?.title ?? "لوحة التشغيل")}</strong></div><div className="ops-top-actions"><LanguageSwitcher/><form action={signOut}><button className="export-button" type="submit">{tr("تسجيل الخروج")}</button></form></div></header>
      {children}
    </main>
  </div>;
}
