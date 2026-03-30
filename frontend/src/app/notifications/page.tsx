"use client";

import React, { useState } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { Bell, Check, CheckCheck, Cake, AlertCircle, Megaphone, Calendar, MessageSquare, Heart } from "lucide-react";
import type { Notification, NotificationsResponse } from "@/types";

const NOTIFICATION_ICONS: Record<string, React.ReactNode> = {
  BIRTHDAY: <Cake size={18} style={{ color: "#eab308" }} />,
  DEATH: <AlertCircle size={18} style={{ color: "#6b7280" }} />,
  ANNOUNCEMENT: <Megaphone size={18} style={{ color: "#6366f1" }} />,
  EVENT: <Calendar size={18} style={{ color: "#22c55e" }} />,
  MESSAGE: <MessageSquare size={18} style={{ color: "#3b82f6" }} />,
  PRAYER: <Heart size={18} style={{ color: "#ef4444" }} />,
};

function timeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

export default function NotificationsPage() {
  const { currentChurch } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<NotificationsResponse>({
    queryKey: ["notifications", page],
    queryFn: () => api.get("/api/notifications", { params: { page, per_page: 20, church_id: currentChurch?.id } }).then((r) => r.data),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => api.put(`/api/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.put("/api/notifications/read-all"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.25rem" }}>
              Notifications
            </h1>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
              {data?.unread ? `${data.unread} unread` : "All caught up!"}
            </p>
          </div>
          {data?.unread ? (
            <button
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
              className="btn-secondary"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <CheckCheck size={16} />
              Mark All Read
            </button>
          ) : null}
        </div>

        {isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton" style={{ height: "72px", borderRadius: "8px" }} />
            ))}
          </div>
        ) : data?.items && data.items.length > 0 ? (
          <div className="card">
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {data.items.map((notification) => (
                <div
                  key={notification.id}
                  style={{
                    display: "flex",
                    gap: "0.75rem",
                    padding: "1rem",
                    background: notification.is_read ? "transparent" : "rgba(99, 102, 241, 0.05)",
                    borderRadius: "8px",
                    transition: "background 0.15s",
                    cursor: "pointer",
                  }}
                  onClick={() => {
                    if (!notification.is_read) {
                      markReadMutation.mutate(notification.id);
                    }
                  }}
                >
                  <div
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "10px",
                      background: "var(--color-bg-secondary)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {NOTIFICATION_ICONS[notification.type] || <Bell size={18} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <h3 style={{ 
                        fontSize: "0.9375rem", 
                        fontWeight: notification.is_read ? 500 : 600,
                        marginBottom: "0.25rem"
                      }}>
                        {notification.title}
                      </h3>
                      <span style={{ 
                        fontSize: "0.75rem", 
                        color: "var(--color-text-secondary)",
                        flexShrink: 0,
                        marginLeft: "0.5rem"
                      }}>
                        {timeAgo(notification.created_at)}
                      </span>
                    </div>
                    {notification.message && (
                      <p style={{ 
                        fontSize: "0.8125rem", 
                        color: "var(--color-text-secondary)",
                        lineHeight: 1.5,
                        margin: 0
                      }}>
                        {notification.message}
                      </p>
                    )}
                  </div>
                  {!notification.is_read && (
                    <div
                      style={{
                        width: "8px",
                        height: "8px",
                        borderRadius: "50%",
                        background: "var(--color-primary)",
                        flexShrink: 0,
                        marginTop: "6px",
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
            <Bell size={48} style={{ margin: "0 auto 1rem", opacity: 0.3 }} />
            <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>
              No Notifications
            </h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
              You're all caught up! New notifications will appear here.
            </p>
          </div>
        )}

        {data && data.total > 20 && (
          <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginTop: "1.5rem" }}>
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn-secondary"
              style={{ padding: "0.5rem 1rem" }}
            >
              Previous
            </button>
            <span style={{ display: "flex", alignItems: "center", padding: "0 1rem", color: "var(--color-text-secondary)" }}>
              Page {page} of {Math.ceil(data.total / 20)}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= Math.ceil(data.total / 20)}
              className="btn-secondary"
              style={{ padding: "0.5rem 1rem" }}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
