"use client";

import React, { useState } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import api from "@/lib/api";
import { MessageSquare, Send, Loader2 } from "lucide-react";
import { getInitials, timeAgo } from "@/lib/utils";
import type { Conversation, Message as MessageType, PaginatedResponse } from "@/types";

export default function MessagesPage() {
  const { currentChurch, user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<{ id: number; name: string } | null>(null);
  const [messageText, setMessageText] = useState("");

  const { data: conversations } = useQuery<Conversation[]>({
    queryKey: ["conversations", currentChurch?.id],
    queryFn: () => api.get(`/api/chat/${currentChurch?.id}/conversations`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  const { data: thread } = useQuery<PaginatedResponse<MessageType>>({
    queryKey: ["thread", currentChurch?.id, selectedUser?.id],
    queryFn: () => api.get(`/api/chat/${currentChurch?.id}/thread/${selectedUser?.id}`).then((r) => r.data),
    enabled: !!currentChurch?.id && !!selectedUser?.id,
  });

  useEffect(() => {
    if (!currentChurch?.id || !user?.id) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/api/chat/${currentChurch.id}/ws?token=${localStorage.getItem("access_token")}`;
    const ws = new WebSocket(wsUrl);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "new_message") {
          queryClient.invalidateQueries({ queryKey: ["thread"] });
          queryClient.invalidateQueries({ queryKey: ["conversations"] });
        }
      } catch (e) {
        console.error("WS Parse error", e);
      }
    };

    return () => {
      ws.close();
    };
  }, [currentChurch?.id, user?.id, queryClient]);

  const sendMsg = useMutation({
    mutationFn: () => api.post(`/api/chat/${currentChurch?.id}`, { receiver_id: selectedUser!.id, content: messageText }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["thread"] }); queryClient.invalidateQueries({ queryKey: ["conversations"] }); setMessageText(""); },
  });

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem" }}>Messages</h1>
        <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: "1rem", height: "calc(100vh - 200px)" }}>
          {/* Conversations List */}
          <div className="card" style={{ padding: 0, overflow: "auto" }}>
            {!conversations?.length ? (
              <div className="empty-state" style={{ padding: "2rem" }}><MessageSquare size={32} /><p style={{ fontSize: "0.8125rem" }}>No conversations yet</p></div>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.user_id}
                  onClick={() => setSelectedUser({ id: c.user_id, name: c.user_name })}
                  style={{
                    display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.875rem 1rem",
                    width: "100%", border: "none", borderBottom: "1px solid var(--color-border)",
                    background: selectedUser?.id === c.user_id ? "rgba(99, 102, 241, 0.08)" : "transparent",
                    cursor: "pointer", textAlign: "left", color: "var(--color-text)",
                  }}
                >
                  <div className="avatar avatar-sm">{getInitials(c.user_name)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontWeight: 500, fontSize: "0.875rem" }}>{c.user_name}</span>
                      {c.unread_count > 0 && (
                        <span style={{ background: "var(--color-primary)", color: "white", borderRadius: "999px", padding: "0.125rem 0.5rem", fontSize: "0.6875rem", fontWeight: 600 }}>
                          {c.unread_count}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {c.last_message}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Message Thread */}
          <div className="card" style={{ display: "flex", flexDirection: "column", padding: 0 }}>
            {!selectedUser ? (
              <div className="empty-state" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
                <MessageSquare size={40} /><p>Select a conversation</p>
              </div>
            ) : (
              <>
                <div style={{ padding: "0.875rem 1rem", borderBottom: "1px solid var(--color-border)", fontWeight: 600 }}>{selectedUser.name}</div>
                <div style={{ flex: 1, overflow: "auto", padding: "1rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {thread?.items?.map((msg) => (
                    <div key={msg.id} style={{ display: "flex", justifyContent: msg.sender_id === user?.id ? "flex-end" : "flex-start" }}>
                      <div style={{
                        maxWidth: "70%", padding: "0.5rem 0.75rem", borderRadius: "12px", fontSize: "0.875rem",
                        background: msg.sender_id === user?.id ? "var(--color-primary)" : "var(--color-bg)",
                        color: msg.sender_id === user?.id ? "white" : "var(--color-text)",
                      }}>
                        {msg.content}
                        <div style={{ fontSize: "0.625rem", opacity: 0.6, marginTop: "0.25rem" }}>{timeAgo(msg.created_at)}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ padding: "0.75rem 1rem", borderTop: "1px solid var(--color-border)", display: "flex", gap: "0.5rem" }}>
                  <input className="input-field" placeholder="Type a message..." value={messageText} onChange={(e) => setMessageText(e.target.value)} style={{ flex: 1 }}
                    onKeyDown={(e) => { if (e.key === "Enter" && messageText.trim()) sendMsg.mutate(); }} />
                  <button className="btn-primary" onClick={() => sendMsg.mutate()} disabled={!messageText.trim() || sendMsg.isPending}>
                    {sendMsg.isPending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
