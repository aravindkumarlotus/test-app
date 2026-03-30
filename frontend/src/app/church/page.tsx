"use client";

import React, { useState } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation } from "@tanstack/react-query";
import api from "@/lib/api";
import { Church, Key, Loader2, Copy, Check } from "lucide-react";

export default function ChurchPage() {
  const { currentChurch, setCurrentChurch, refreshUser } = useAuth();
  const [showJoin, setShowJoin] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [copied, setCopied] = useState(false);

  const { data: churches, refetch } = useQuery({
    queryKey: ["my-churches"],
    queryFn: () => api.get("/api/churches/").then((r) => r.data),
  });

  const joinMutation = useMutation({
    mutationFn: () => api.post("/api/auth/join-church", { invite_code: inviteCode }),
    onSuccess: () => { refetch(); refreshUser(); setShowJoin(false); setInviteCode(""); },
  });

  const handleSelect = (church: any) => {
    setCurrentChurch({ id: church.id, name: church.name, invite_code: church.invite_code, location: church.location, role: church.role } as any);
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>My Churches</h1>
          <button className="btn-secondary" onClick={() => setShowJoin(true)}><Key size={16} /> Join Church</button>
        </div>

        {!churches?.length ? (
          <div className="empty-state">
            <Church size={40} />
            <p>You haven't joined any church yet.</p>
            <p style={{ fontSize: "0.875rem", marginTop: "0.5rem" }}>Use an invite code to join an existing church.</p>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "1rem" }}>
            {churches.map((c: any) => (
              <div key={c.id} className="card" style={{ borderColor: currentChurch?.id === c.id ? "var(--color-primary)" : undefined }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.75rem" }}>
                  <h3 style={{ fontWeight: 600 }}>{c.name}</h3>
                  <span className="badge badge-primary">{c.role}</span>
                </div>
                {c.location && <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", marginBottom: "0.5rem" }}>{c.location}</p>}
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>Invite Code:</span>
                  <code style={{ background: "var(--color-bg)", padding: "0.25rem 0.5rem", borderRadius: "4px", fontSize: "0.8125rem", fontFamily: "monospace" }}>{c.invite_code}</code>
                  <button onClick={() => copyCode(c.invite_code)} style={{ background: "none", border: "none", color: "var(--color-text-secondary)", cursor: "pointer", padding: "2px" }}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <div style={{ display: "flex", gap: "0.375rem", fontSize: "0.8125rem", color: "var(--color-text-secondary)", marginBottom: "0.75rem" }}>
                  {c.member_count} members
                </div>
                {currentChurch?.id !== c.id && (
                  <button className="btn-secondary" style={{ width: "100%" }} onClick={() => handleSelect(c)}>Select as Active Church</button>
                )}
                {currentChurch?.id === c.id && (
                  <div style={{ textAlign: "center", fontSize: "0.8125rem", color: "var(--color-success)", fontWeight: 500 }}>✓ Active Church</div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Join Modal */}
        {showJoin && (
          <div className="modal-overlay" onClick={() => setShowJoin(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "1.25rem" }}>Join a Church</h2>
              <form onSubmit={(e) => { e.preventDefault(); joinMutation.mutate(); }}>
                <div style={{ marginBottom: "1.5rem" }}><label className="label">Invite Code</label><input className="input-field" placeholder="e.g. STMARYS1" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} required /></div>
                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowJoin(false)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={joinMutation.isPending}>{joinMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Join"}</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
