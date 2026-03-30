"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, Calendar, UserCog, MessageSquare,
  Heart, Bell, BookOpen, Church, Megaphone, Settings,
  Music, HelpCircle, Newspaper, ShieldCheck
} from "lucide-react";
import { useAuth } from "@/providers/auth-provider";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/directory", label: "Directory", icon: Users },
  { href: "/events", label: "Events", icon: Calendar },
  { href: "/committees", label: "Committees", icon: UserCog },
  { href: "/feed", label: "Feed", icon: Newspaper },
  { href: "/prayers", label: "Prayers", icon: Heart },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/announcements", label: "Announcements", icon: Megaphone },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/bible", label: "Bible", icon: BookOpen },
  { href: "/donations", label: "Donations", icon: Heart },
];

const extraItems = [
  { href: "/songs", label: "Songs", icon: Music },
  { href: "/quizzes", label: "Quizzes", icon: HelpCircle },
];

const adminItems = [
  { href: "/church", label: "Church Settings", icon: Church },
  { href: "/admin", label: "Admin Panel", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { currentChurch, user } = useAuth();

  const role = currentChurch?.role;
  const isAdmin = role === "Super Admin" || role === "Church Admin" || role === "Priest";
  const isSuperAdmin = user?.is_superadmin;

  return (
    <aside
      style={{
        width: "260px",
        height: "100vh",
        position: "fixed",
        left: 0,
        top: 0,
        background: "var(--color-primary)",
        borderRight: "1px solid rgba(255, 255, 255, 0.1)",
        display: "flex",
        flexDirection: "column",
        zIndex: 40,
        overflow: "hidden",
      }}
    >
      {/* Logo */}
      <div style={{ padding: "1.25rem 1.5rem", borderBottom: "1px solid rgba(255, 255, 255, 0.1)" }}>
        <Link href="/dashboard" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, var(--color-accent), #3DA898)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              fontSize: "1rem",
              color: "white",
            }}
          >
            H
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: "1.125rem", color: "white" }}>Hibacu</div>
            <div style={{ fontSize: "0.6875rem", color: "rgba(255, 255, 255, 0.6)" }}>
              {currentChurch?.name || "No church selected"}
            </div>
          </div>
        </Link>
      </div>

      {/* Nav Items */}
      <nav style={{ flex: 1, overflowY: "auto", padding: "0.75rem" }}>
        <div style={{ marginBottom: "0.5rem" }}>
          <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "rgba(255, 255, 255, 0.5)", textTransform: "uppercase", letterSpacing: "0.05em", padding: "0.5rem 0.75rem" }}>
            Main
          </div>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  padding: "0.625rem 0.75rem",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontSize: "0.875rem",
                  fontWeight: isActive ? 500 : 400,
                  color: isActive ? "white" : "rgba(255, 255, 255, 0.7)",
                  background: isActive ? "rgba(82, 196, 177, 0.2)" : "transparent",
                  transition: "all 0.15s ease",
                  marginBottom: "2px",
                }}
              >
                <Icon size={18} style={{ opacity: isActive ? 1 : 0.7 }} />
                {item.label}
                {isActive && (
                  <div
                    style={{
                      width: "4px",
                      height: "4px",
                      borderRadius: "50%",
                      background: "var(--color-accent)",
                      marginLeft: "auto",
                    }}
                  />
                )}
              </Link>
            );
          })}
        </div>

        <div style={{ marginBottom: "0.5rem" }}>
          <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "rgba(255, 255, 255, 0.5)", textTransform: "uppercase", letterSpacing: "0.05em", padding: "0.5rem 0.75rem" }}>
            Extras
          </div>
          {extraItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  padding: "0.625rem 0.75rem",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontSize: "0.875rem",
                  color: isActive ? "white" : "rgba(255, 255, 255, 0.7)",
                  background: isActive ? "rgba(82, 196, 177, 0.2)" : "transparent",
                  transition: "all 0.15s ease",
                  marginBottom: "2px",
                }}
              >
                <Icon size={18} style={{ opacity: isActive ? 1 : 0.7 }} />
                {item.label}
              </Link>
            );
          })}
        </div>

        {isAdmin && (
          <div>
            <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "rgba(255, 255, 255, 0.5)", textTransform: "uppercase", letterSpacing: "0.05em", padding: "0.5rem 0.75rem" }}>
              Admin
            </div>
            {adminItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                    padding: "0.625rem 0.75rem",
                    borderRadius: "8px",
                    textDecoration: "none",
                    fontSize: "0.875rem",
                    color: isActive ? "white" : "rgba(255, 255, 255, 0.7)",
                    background: isActive ? "rgba(82, 196, 177, 0.2)" : "transparent",
                    transition: "all 0.15s ease",
                    marginBottom: "2px",
                  }}
                >
                  <Icon size={18} style={{ opacity: isActive ? 1 : 0.7 }} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}

        {isSuperAdmin && (
          <div style={{ marginTop: "0.5rem" }}>
            <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "var(--color-accent)", textTransform: "uppercase", letterSpacing: "0.05em", padding: "0.5rem 0.75rem" }}>
              Controller
            </div>
            <Link
              href="/super-admin"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                padding: "0.625rem 0.75rem",
                borderRadius: "8px",
                textDecoration: "none",
                fontSize: "0.875rem",
                color: pathname === "/super-admin" ? "white" : "rgba(255, 255, 255, 0.7)",
                background: pathname === "/super-admin" ? "rgba(82, 196, 177, 0.2)" : "transparent",
                transition: "all 0.15s ease",
                marginBottom: "2px",
                fontWeight: 500,
              }}
            >
              <ShieldCheck size={18} />
              Controller Panel
            </Link>
          </div>
        )}
      </nav>
    </aside>
  );
}
