"use client";

import React from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Users, Calendar, UserCog, Heart, Newspaper, Home, Megaphone, MessageSquare, Sparkles, RotateCcw, BookOpen, Bell } from "lucide-react";
import Link from "next/link";
import type { ChurchReport } from "@/types";

interface BibleRandomVerse {
  book_name: string;
  malayalam_name: string | null;
  chapter: number;
  verse: number;
  content: string;
}

interface DashboardAnnouncement {
  id: number;
  title: string;
  content: string;
  type: string;
  priority: string;
  is_pinned: boolean;
  created_at: string;
}

export default function DashboardPage() {
  const { currentChurch, user } = useAuth();

  const { data: report } = useQuery<ChurchReport>({
    queryKey: ["church-report", currentChurch?.id],
    queryFn: () => api.get(`/api/churches/${currentChurch?.id}/report`).then((r) => r.data),
    enabled: !!currentChurch?.id && ["Super Admin", "Church Admin", "Priest"].includes(currentChurch?.role || ""),
    staleTime: 5 * 60 * 1000,
  });

  const isAdmin = currentChurch && ["Super Admin", "Church Admin", "Priest"].includes(currentChurch.role || "");

  const { data: randomVerse, refetch: refreshRandom } = useQuery<BibleRandomVerse>({
    queryKey: ["bible-random-verse"],
    queryFn: () => api.get("/api/bible/random-verse").then((r) => r.data),
    staleTime: 0,
  });

  const { data: announcementsData } = useQuery<{ items: DashboardAnnouncement[] }>({
    queryKey: ["announcements-latest", currentChurch?.id],
    queryFn: () => api.get("/api/announcements/latest", { params: { church_id: currentChurch?.id, limit: 5 } }).then((r) => r.data),
    enabled: !!currentChurch?.id,
    staleTime: 5 * 60 * 1000,
  });

  const stats = [
    { label: "Members", value: report?.total_members ?? 0, icon: Users, color: "#6366f1" },
    { label: "Families", value: report?.total_families ?? 0, icon: Home, color: "#a78bfa" },
    { label: "Events", value: report?.total_events ?? 0, icon: Calendar, color: "#22c55e" },
    { label: "Committees", value: report?.total_committees ?? 0, icon: UserCog, color: "#eab308" },
    { label: "Feed Posts", value: report?.total_posts ?? 0, icon: Newspaper, color: "#3b82f6" },
    { label: "Prayers", value: report?.total_prayers ?? 0, icon: Heart, color: "#ef4444" },
  ];

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ marginBottom: "2rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.25rem" }}>
            Welcome back, {user?.name?.split(" ")[0]} 👋
          </h1>
          <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
            {currentChurch ? `Here's an overview of ${currentChurch.name}` : "Select a church to get started"}
          </p>
        </div>

        {/* Daily Verse Card */}
        <div style={{ 
          background: "linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(139, 92, 246, 0.1))",
          border: "1px solid rgba(99, 102, 241, 0.2)",
          borderRadius: "16px",
          padding: "1.5rem",
          marginBottom: "2rem",
          display: "flex",
          alignItems: "flex-start",
          gap: "1rem"
        }}>
          <div style={{
            width: "48px",
            height: "48px",
            borderRadius: "12px",
            background: "linear-gradient(135deg, var(--color-primary), var(--color-accent))",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0
          }}>
            <Sparkles size={24} color="white" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-primary)", textTransform: "uppercase" }}>
                ഇന്നത്തെ വാക്യം | Daily Verse
              </span>
              <button
                onClick={() => refreshRandom()}
                style={{
                  background: "rgba(99, 102, 241, 0.2)",
                  border: "none",
                  borderRadius: "6px",
                  padding: "0.25rem 0.5rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.25rem",
                  color: "var(--color-primary)",
                  fontSize: "0.6875rem",
                  fontWeight: 500,
                }}
              >
                <RotateCcw size={10} />
              </button>
            </div>
            {randomVerse ? (
              <>
                <p className="malayalam-text" style={{ fontSize: "1rem", lineHeight: 1.7, marginBottom: "0.75rem", fontStyle: "italic" }}>
                  "{randomVerse.content}"
                </p>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                    {randomVerse.book_name} {randomVerse.chapter}:{randomVerse.verse}
                  </span>
                  <Link 
                    href="/bible" 
                    style={{ 
                      display: "flex", 
                      alignItems: "center", 
                      gap: "0.375rem",
                      color: "var(--color-primary)", 
                      fontSize: "0.8125rem", 
                      fontWeight: 500,
                      textDecoration: "none"
                    }}
                  >
                    <BookOpen size={14} />
                    Read Bible
                  </Link>
                </div>
              </>
            ) : (
              <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>Loading verse...</p>
            )}
          </div>
        </div>

        {!currentChurch && (
          <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
            <Megaphone size={40} style={{ margin: "0 auto 1rem", opacity: 0.4 }} />
            <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>No Church Selected</h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem", marginBottom: "1rem" }}>
              Create a new church or join one using an invite code.
            </p>
            <a href="/church" className="btn-primary">Go to Church Settings</a>
          </div>
        )}

        {currentChurch && (
          <>
            {/* Announcements Section */}
            <div className="card" style={{ marginBottom: "2rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 style={{ fontSize: "1rem", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Megaphone size={18} style={{ color: "var(--color-primary)" }} />
                  Announcements
                </h2>
                <Link 
                  href="/announcements"
                  style={{ 
                    fontSize: "0.8125rem", 
                    color: "var(--color-primary)",
                    textDecoration: "none"
                  }}
                >
                  View All →
                </Link>
              </div>
              {announcementsData?.items && announcementsData.items.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {announcementsData.items.slice(0, 3).map((announcement) => (
                    <div 
                      key={announcement.id}
                      style={{
                        padding: "0.875rem",
                        background: announcement.priority === "important" 
                          ? "rgba(239, 68, 68, 0.1)" 
                          : "var(--color-bg-secondary)",
                        borderRadius: "8px",
                        borderLeft: `3px solid ${announcement.priority === "important" ? "var(--color-danger)" : "var(--color-primary)"}`,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                        {announcement.is_pinned && (
                          <span style={{ 
                            fontSize: "0.625rem", 
                            fontWeight: 600, 
                            textTransform: "uppercase",
                            background: "var(--color-primary)",
                            color: "white",
                            padding: "0.125rem 0.375rem",
                            borderRadius: "4px"
                          }}>
                            Pinned
                          </span>
                        )}
                        <span style={{
                          fontSize: "0.75rem",
                          background: announcement.type === "GLOBAL" ? "#6366f1" : 
                                       announcement.type === "CHURCH" ? "#22c55e" : "#eab308",
                          color: "white",
                          padding: "0.125rem 0.375rem",
                          borderRadius: "4px"
                        }}>
                          {announcement.type}
                        </span>
                      </div>
                      <h3 style={{ fontSize: "0.9375rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                        {announcement.title}
                      </h3>
                      <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
                        {announcement.content}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem", textAlign: "center", padding: "1rem" }}>
                  No announcements yet
                </p>
              )}
            </div>

            {/* Quick Actions */}
            <div className="card" style={{ marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Quick Actions</h2>
              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                <a href="/events" className="btn-secondary"><Calendar size={16} /> Events</a>
                <a href="/feed" className="btn-secondary"><Newspaper size={16} /> Feed</a>
                <a href="/chat" className="btn-secondary"><MessageSquare size={16} /> Chat</a>
                <a href="/prayers" className="btn-secondary"><Heart size={16} /> Prayers</a>
              </div>
            </div>

            {/* Stats Grid */}
            {isAdmin && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
                {stats.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="stat-card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div>
                          <div className="stat-value">{item.value}</div>
                          <div className="stat-label">{item.label}</div>
                        </div>
                        <div className="stat-icon" style={{ background: `${item.color}20` }}>
                          <Icon size={20} style={{ color: item.color }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Church Info */}
            <div className="card">
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Church Info</h2>
              <div style={{ display: "grid", gap: "0.5rem", fontSize: "0.875rem" }}>
                <div><span style={{ color: "var(--color-text-secondary)" }}>Name:</span> {currentChurch.name}</div>
                {currentChurch.location && <div><span style={{ color: "var(--color-text-secondary)" }}>Location:</span> {currentChurch.location}</div>}
                {currentChurch.invite_code && (
                  <div>
                    <span style={{ color: "var(--color-text-secondary)" }}>Invite Code:</span>{" "}
                    <span style={{ fontFamily: "monospace", background: "var(--color-bg)", padding: "0.25rem 0.5rem", borderRadius: "4px" }}>{currentChurch.invite_code}</span>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
