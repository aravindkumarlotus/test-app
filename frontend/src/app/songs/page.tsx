"use client";

import React from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Music } from "lucide-react";

export default function SongsPage() {
  const { currentChurch } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["songs", currentChurch?.id],
    queryFn: () => api.get(`/api/extras/${currentChurch?.id}/songs`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem" }}>Songs</h1>
        {isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: "60px", borderRadius: "8px" }} />)}</div>
        ) : !data?.items?.length ? (
          <div className="empty-state"><Music size={40} /><p>No songs yet</p></div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {data.items.map((song: any) => (
              <div key={song.id} className="card">
                <h3 style={{ fontWeight: 600, marginBottom: "0.25rem" }}>{song.title}</h3>
                {song.author && <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", marginBottom: "0.5rem" }}>by {song.author}</p>}
                {song.lyrics && <pre style={{ fontSize: "0.8125rem", whiteSpace: "pre-wrap", color: "var(--color-text-secondary)", fontFamily: "inherit" }}>{song.lyrics}</pre>}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
