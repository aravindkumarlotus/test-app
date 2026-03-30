"use client";

import React, { useState } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { Heart, MessageCircle, Send, Plus, Loader2 } from "lucide-react";
import { getInitials, timeAgo } from "@/lib/utils";
import type { PrayerRequest, PaginatedResponse } from "@/types";

export default function PrayersPage() {
  const { currentChurch, user } = useAuth();
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const { data, isLoading } = useQuery<PaginatedResponse<PrayerRequest>>({
    queryKey: ["prayers", currentChurch?.id],
    queryFn: () => api.get(`/api/prayers/${currentChurch?.id}`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  const createMutation = useMutation({
    mutationFn: () => api.post(`/api/prayers/${currentChurch?.id}`, { title, content }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["prayers"] }); setShowCreate(false); setTitle(""); setContent(""); },
  });

  return (
    <AppLayout>
      <div className="animate-fade-in" style={{ maxWidth: "640px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Prayer Wall</h1>
          <button className="btn-primary" onClick={() => setShowCreate(true)}><Plus size={16} /> Submit Prayer</button>
        </div>

        {isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: "100px", borderRadius: "12px" }} />)}</div>
        ) : !data?.items?.length ? (
          <div className="empty-state"><Heart size={40} /><p>No prayer requests yet</p></div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {data.items.map((prayer) => (
              <div key={prayer.id} className="card">
                <div style={{ display: "flex", gap: "0.75rem", marginBottom: "0.5rem" }}>
                  <div className="avatar avatar-sm">{getInitials(prayer.author_name || "?")}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>{prayer.author_name}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{timeAgo(prayer.created_at)}</div>
                  </div>
                  {prayer.is_answered && <span className="badge badge-success">Answered</span>}
                </div>
                <h3 style={{ fontWeight: 600, marginBottom: "0.375rem" }}>{prayer.title}</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)", lineHeight: 1.6, marginBottom: "0.5rem" }}>{prayer.content}</p>
                <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                  <MessageCircle size={14} /> {prayer.comment_count} responses
                </div>
              </div>
            ))}
          </div>
        )}

        {showCreate && (
          <div className="modal-overlay" onClick={() => setShowCreate(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "1.25rem" }}>Submit Prayer Request</h2>
              <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
                <div style={{ marginBottom: "1rem" }}><label className="label">Title</label><input className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
                <div style={{ marginBottom: "1.5rem" }}><label className="label">Prayer Request</label><textarea className="input-field" value={content} onChange={(e) => setContent(e.target.value)} required style={{ minHeight: "100px" }} /></div>
                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
                    {createMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Submit"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
