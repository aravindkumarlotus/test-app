"use client";

import React from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Settings, Users, Calendar, UserCog, Newspaper, Heart } from "lucide-react";
import type { ChurchReport } from "@/types";

export default function AdminPage() {
  const { currentChurch } = useAuth();

  const { data: report } = useQuery<ChurchReport>({
    queryKey: ["church-report", currentChurch?.id],
    queryFn: () => api.get(`/api/churches/${currentChurch?.id}/report`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem" }}>Admin Panel</h1>

        {!currentChurch ? (
          <div className="empty-state"><Settings size={40} /><p>Select a church first</p></div>
        ) : (
          <>
            <div className="card" style={{ marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Church Overview — {currentChurch.name}</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "1rem" }}>
                {[
                  { label: "Members", value: report?.total_members ?? 0, icon: Users, color: "#6366f1" },
                  { label: "Events", value: report?.total_events ?? 0, icon: Calendar, color: "#22c55e" },
                  { label: "Committees", value: report?.total_committees ?? 0, icon: UserCog, color: "#eab308" },
                  { label: "Feed Posts", value: report?.total_posts ?? 0, icon: Newspaper, color: "#3b82f6" },
                  { label: "Prayers", value: report?.total_prayers ?? 0, icon: Heart, color: "#ef4444" },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="stat-card">
                      <div className="stat-value">{item.value}</div>
                      <div className="stat-label">{item.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <a href="/directory" className="card" style={{ textDecoration: "none", color: "var(--color-text)" }}>
                <Users size={24} style={{ color: "var(--color-primary)", marginBottom: "0.75rem" }} />
                <h3 style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Directory</h3>
                <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>View and manage church directory</p>
              </a>
              <a href="/events" className="card" style={{ textDecoration: "none", color: "var(--color-text)" }}>
                <Calendar size={24} style={{ color: "var(--color-success)", marginBottom: "0.75rem" }} />
                <h3 style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Manage Events</h3>
                <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>Create and manage church events</p>
              </a>
              <a href="/announcements" className="card" style={{ textDecoration: "none", color: "var(--color-text)" }}>
                <Newspaper size={24} style={{ color: "var(--color-warning)", marginBottom: "0.75rem" }} />
                <h3 style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Announcements</h3>
                <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>Post announcements to all members</p>
              </a>
              <a href="/church" className="card" style={{ textDecoration: "none", color: "var(--color-text)" }}>
                <Settings size={24} style={{ color: "var(--color-text-secondary)", marginBottom: "0.75rem" }} />
                <h3 style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Church Settings</h3>
                <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>Edit church details and configurations</p>
              </a>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
