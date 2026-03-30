"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Bell, LogOut, User, ChevronDown } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { getInitials } from "@/lib/utils";

export default function Navbar() {
  const { user, currentChurch, logout } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data: unreadData } = useQuery<{ unread: number }>({
    queryKey: ["notifications-unread"],
    queryFn: () => api.get("/api/notifications/unread-count").then((r) => r.data),
    refetchInterval: 60000,
  });

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const unreadCount = unreadData?.unread ?? 0;

  return (
    <header
      style={{
        height: "64px",
        background: "white",
        borderBottom: "1px solid var(--color-border)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 1.5rem",
        position: "sticky",
        top: 0,
        zIndex: 30,
        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
        <h1 style={{ fontSize: "1.125rem", fontWeight: 600, color: "var(--color-primary)" }}>
          {currentChurch?.name || "Hibacu"}
        </h1>
        {currentChurch?.role && (
          <span className="badge badge-primary">{currentChurch.role}</span>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        {/* Notifications */}
        <Link
          href="/notifications"
          style={{
            width: "40px",
            height: "40px",
            borderRadius: "10px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: unreadCount > 0 ? "rgba(99, 102, 241, 0.1)" : "var(--color-bg-secondary)",
            border: "1px solid var(--color-border)",
            color: unreadCount > 0 ? "var(--color-primary)" : "var(--color-secondary)",
            textDecoration: "none",
            transition: "all 0.15s ease",
            position: "relative",
          }}
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span
              style={{
                position: "absolute",
                top: "6px",
                right: "6px",
                minWidth: "18px",
                height: "18px",
                borderRadius: "9px",
                background: "var(--color-danger)",
                color: "white",
                fontSize: "0.6875rem",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "0 4px",
              }}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Link>

        {/* User menu */}
        <div ref={menuRef} style={{ position: "relative" }}>
          <button
            onClick={() => setShowMenu(!showMenu)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.375rem 0.75rem",
              borderRadius: "10px",
              border: "1px solid var(--color-border)",
              background: "white",
              color: "var(--color-text)",
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            <div className="avatar avatar-sm">
              {user ? getInitials(user.name) : "?"}
            </div>
            <span style={{ fontSize: "0.875rem", fontWeight: 500, maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {user?.name || "User"}
            </span>
            <ChevronDown size={14} style={{ opacity: 0.5 }} />
          </button>

          {showMenu && (
            <div
              style={{
                position: "absolute",
                right: 0,
                top: "calc(100% + 8px)",
                width: "200px",
                background: "white",
                border: "1px solid var(--color-border)",
                borderRadius: "10px",
                overflow: "hidden",
                boxShadow: "0 10px 40px rgba(0, 0, 0, 0.12)",
              }}
              className="animate-fade-in"
            >
              <Link
                href="/profile"
                onClick={() => setShowMenu(false)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.75rem 1rem",
                  textDecoration: "none",
                  color: "var(--color-text)",
                  fontSize: "0.875rem",
                  transition: "background 0.15s",
                }}
              >
                <User size={16} />
                Profile
              </Link>
              <button
                onClick={() => { setShowMenu(false); logout(); }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.75rem 1rem",
                  width: "100%",
                  border: "none",
                  borderTop: "1px solid var(--color-border)",
                  background: "transparent",
                  color: "var(--color-danger)",
                  fontSize: "0.875rem",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <LogOut size={16} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
