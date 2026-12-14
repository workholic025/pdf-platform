"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, User, Shield, Users, Settings, FileSignature,
  CreditCard, LogOut, ChevronRight, Menu, X, Zap, FileText,
  PenTool, BookOpen, Send, Inbox, CheckSquare, LayoutTemplate,
  Contact, Bell, Globe, Workflow, MapPin, Receipt, Building2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  children?: NavItem[];
}

const NAV: Array<{ section: string; items: NavItem[] }> = [
  {
    section: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
    ],
  },
  {
    section: "Account",
    items: [
      { href: "/dashboard/profile", label: "Profile", icon: <User size={16} /> },
      { href: "/dashboard/security", label: "Security", icon: <Shield size={16} /> },
      { href: "/dashboard/teams", label: "Teams", icon: <Users size={16} /> },
    ],
  },
  {
    section: "Settings",
    items: [
      { href: "/dashboard/settings/tools", label: "Tool Preferences", icon: <Settings size={16} /> },
      { href: "/dashboard/settings/workflows", label: "Workflows", icon: <Workflow size={16} /> },
      { href: "/dashboard/settings/regions", label: "Processing Region", icon: <MapPin size={16} /> },
    ],
  },
  {
    section: "Signatures",
    items: [
      { href: "/dashboard/signatures", label: "My Signatures", icon: <PenTool size={16} /> },
      { href: "/dashboard/signatures/sent", label: "Sent", icon: <Send size={16} /> },
      { href: "/dashboard/signatures/inbox", label: "Inbox", icon: <Inbox size={16} /> },
      { href: "/dashboard/signatures/signed", label: "Signed", icon: <CheckSquare size={16} /> },
      { href: "/dashboard/signatures/templates", label: "Templates", icon: <LayoutTemplate size={16} /> },
      { href: "/dashboard/signatures/contacts", label: "Contacts", icon: <Contact size={16} /> },
      { href: "/dashboard/signatures/settings", label: "Sig Settings", icon: <Bell size={16} /> },
    ],
  },
  {
    section: "Billing",
    items: [
      { href: "/dashboard/billing/plans", label: "Plans", icon: <Zap size={16} /> },
      { href: "/dashboard/billing/business", label: "Business Info", icon: <Building2 size={16} /> },
      { href: "/dashboard/billing/invoices", label: "Invoices", icon: <Receipt size={16} /> },
    ],
  },
];

const PLAN_COLORS: Record<string, string> = {
  free: "#64748b",
  pro: "#4f46e5",
  business: "#f59e0b",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobOpen, setMobOpen] = useState(false);

  useEffect(() => {
    setMobOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = mobOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobOpen]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const avatarLetter = user?.full_name?.[0]?.toUpperCase() ?? user?.email?.[0]?.toUpperCase() ?? "U";
  const planColor = PLAN_COLORS[user?.plan_tier ?? "free"] ?? "#64748b";

  const SidebarContent = () => (
    <div className="dash-sidebar-inner">
      {/* Logo */}
      <Link href="/" className="dash-sidebar-logo">
        <span className="dash-sidebar-logo-icon">D</span>
        <span>Dox<span style={{ color: "#4f46e5" }}>PDF</span></span>
      </Link>

      {/* User avatar section */}
      <div className="dash-user-block">
        <div className="dash-avatar" style={{ background: planColor }}>
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt={avatarLetter} className="dash-avatar-img" />
          ) : (
            avatarLetter
          )}
        </div>
        <div className="dash-user-info">
          <span className="dash-user-name">{user?.full_name ?? user?.email?.split("@")[0] ?? "User"}</span>
          <span className="dash-user-email">{user?.email}</span>
          <span className="dash-plan-badge" style={{ background: `${planColor}18`, color: planColor }}>
            {(user?.plan_tier ?? "free").charAt(0).toUpperCase() + (user?.plan_tier ?? "free").slice(1)}
          </span>
        </div>
      </div>

      {/* Nav sections */}
      <nav className="dash-nav">
        {NAV.map(group => (
          <div key={group.section} className="dash-nav-section">
            <p className="dash-nav-section-label">{group.section}</p>
            {group.items.map(item => {
              const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`dash-nav-item ${active ? "active" : ""}`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {active && <ChevronRight size={12} className="dash-nav-arr" />}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom actions */}
      <div className="dash-sidebar-footer">
        <Link href="/" className="dash-footer-link">
          <FileText size={14} />
          <span>PDF Tools</span>
        </Link>
        <button className="dash-logout-btn" onClick={handleLogout}>
          <LogOut size={14} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="dash-root">
      {/* Desktop sidebar */}
      <aside className="dash-sidebar">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar overlay */}
      {mobOpen && (
        <div className="dash-mob-overlay" onClick={() => setMobOpen(false)}>
          <aside className="dash-sidebar dash-sidebar-mob" onClick={e => e.stopPropagation()}>
            <button className="dash-mob-close" onClick={() => setMobOpen(false)}>
              <X size={18} />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="dash-main">
        {/* Mobile top bar */}
        <div className="dash-topbar">
          <button className="dash-mob-toggle" onClick={() => setMobOpen(v => !v)}>
            <Menu size={18} />
          </button>
          <Link href="/" className="dash-topbar-logo">
            <span className="dash-topbar-logo-icon">D</span>
            <span>Dox<span style={{ color: "#4f46e5" }}>PDF</span></span>
          </Link>
          <div className="dash-topbar-avatar" style={{ background: planColor }}>
            {avatarLetter}
          </div>
        </div>

        <div className="dash-content">
          {children}
        </div>
      </div>
    </div>
  );
}
