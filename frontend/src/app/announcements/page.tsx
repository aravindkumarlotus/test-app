"use client";

import React from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Megaphone, Pin } from "lucide-react";
import { timeAgo, getInitials } from "@/lib/utils";
import type { Announcement, PaginatedResponse } from "@/types";

export default function AnnouncementsPage() {
  const { currentChurch } = useAuth();

  const { data, isLoading } = useQuery<PaginatedResponse<Announcement>>({
    queryKey: ["announcements", currentChurch?.id],
    queryFn: () => api.get(`/api/announcements/${currentChurch?.id}`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  return (
    <AppLayout>
      <div className="animate-fade-in" style={{ maxWidth: "640px" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem" }}>Announcements</h1>
        {isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: "100px", borderRadius: "12px" }} />)}</div>
        ) : !data?.items?.length ? (
          <div className="empty-state"><Megaphone size={40} /><p>No announcements yet</p></div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {data.items.map((a) => (
              <div key={a.id} className="card" style={{ borderColor: a.is_pinned ? "rgba(234, 179, 8, 0.3)" : undefined }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem" }}>
                  <div className="avatar avatar-sm">{getInitials(a.author_name || "?")}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                      <span style={{ fontWeight: 500, fontSize: "0.875rem" }}>{a.author_name}</span>
                      {a.is_pinned && <span className="badge badge-warning"><Pin size={10} /> Pinned</span>}
                    </div>
                    <h3 style={{ fontWeight: 600, marginBottom: "0.375rem" }}>{a.title}</h3>
                    <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)", lineHeight: 1.6 }}>{a.content}</p>
                    <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)", marginTop: "0.5rem" }}>{timeAgo(a.created_at)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
