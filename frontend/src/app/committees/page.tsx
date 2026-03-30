"use client";

import React, { useState } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { UserCog, Users, Plus, X, Loader2, UserPlus, Trash2 } from "lucide-react";
import type { Committee } from "@/types";

interface CommitteeMember {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  role_in_committee: string;
  joined_at: string;
}

interface CommitteeWithMembers extends Committee {
  is_member?: boolean;
  my_role?: string;
}

export default function CommitteesPage() {
  const { currentChurch, user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCommittee, setSelectedCommittee] = useState<CommitteeWithMembers | null>(null);
  const [showAddMember, setShowAddMember] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [searchEmail, setSearchEmail] = useState("");

  const canCreateCommittee = currentUser && ["Super Admin", "Church Admin", "Priest"].includes(currentUser.role || "");
  const canManage = currentUser && ["Super Admin", "Church Admin", "Priest"].includes(currentUser.role || "");

  const { data: committees, isLoading } = useQuery<Committee[]>({
    queryKey: ["committees", currentChurch?.id],
    queryFn: () => api.get(`/api/committees/${currentChurch?.id}`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  const { data: members } = useQuery<CommitteeMember[]>({
    queryKey: ["committee-members", currentChurch?.id, selectedCommittee?.id],
    queryFn: () => api.get(`/api/committees/${currentChurch?.id}/${selectedCommittee?.id}/members`).then((r) => r.data),
    enabled: !!currentChurch?.id && !!selectedCommittee?.id,
  });

  const { data: myMembership } = useQuery<{ is_member: boolean; role_in_committee?: string }>({
    queryKey: ["my-membership", currentChurch?.id, selectedCommittee?.id],
    queryFn: () => api.get(`/api/committees/${currentChurch?.id}/${selectedCommittee?.id}/my-membership`).then((r) => r.data),
    enabled: !!currentChurch?.id && !!selectedCommittee?.id,
  });

  const { data: directory } = useQuery<{ items: any[] }>({
    queryKey: ["directory", currentChurch?.id],
    queryFn: () => api.get(`/api/churches/${currentChurch?.id}/members`, { params: { per_page: 100 } }).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  const createMutation = useMutation({
    mutationFn: () => api.post(`/api/committees/${currentChurch?.id}`, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["committees", currentChurch?.id] });
      setShowCreate(false);
      setForm({ name: "", description: "" });
    },
  });

  const joinMutation = useMutation({
    mutationFn: () => api.post(`/api/committees/${currentChurch?.id}/${selectedCommittee?.id}/join`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-membership", currentChurch?.id, selectedCommittee?.id] });
      queryClient.invalidateQueries({ queryKey: ["committee-members", currentChurch?.id, selectedCommittee?.id] });
      queryClient.invalidateQueries({ queryKey: ["committees", currentChurch?.id] });
    },
  });

  const addMemberMutation = useMutation({
    mutationFn: (userId: number) => api.post(`/api/committees/${currentChurch?.id}/${selectedCommittee?.id}/members`, {
      user_id: userId,
      role_in_committee: "member",
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["committee-members", currentChurch?.id, selectedCommittee?.id] });
      queryClient.invalidateQueries({ queryKey: ["committees", currentChurch?.id] });
      setShowAddMember(false);
      setSearchEmail("");
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (cmId: number) => api.delete(`/api/committees/${currentChurch?.id}/${selectedCommittee?.id}/members/${cmId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["committee-members", currentChurch?.id, selectedCommittee?.id] });
      queryClient.invalidateQueries({ queryKey: ["committees", currentChurch?.id] });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ cmId, role }: { cmId: number; role: string }) =>
      api.put(`/api/committees/${currentChurch?.id}/${selectedCommittee?.id}/members/${cmId}?role=${encodeURIComponent(role)}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["committee-members", currentChurch?.id, selectedCommittee?.id] });
    },
  });

  const deleteCommitteeMutation = useMutation({
    mutationFn: () => api.delete(`/api/committees/${currentChurch?.id}/${selectedCommittee?.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["committees", currentChurch?.id] });
      setSelectedCommittee(null);
    },
  });

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "secretary": return "bg-yellow-100 text-yellow-800";
      case "treasury": return "bg-green-100 text-green-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const nonMembers = directory?.items?.filter((m: any) => {
    return !members?.some((cm) => cm.user_id === m.id);
  }) || [];

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Committees</h1>
          {canCreateCommittee && (
            <button className="btn-primary" onClick={() => setShowCreate(true)}>
              <Plus size={16} /> New Committee
            </button>
          )}
        </div>

        {isLoading ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem" }}>
            {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: "120px", borderRadius: "12px" }} />)}
          </div>
        ) : !committees?.length ? (
          <div className="empty-state"><UserCog size={40} /><p>No committees yet</p><p style={{ fontSize: "0.875rem", marginTop: "0.5rem" }}>Create one to get started!</p></div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem" }}>
            {committees.map((c) => (
              <div key={c.id} className="card" style={{ cursor: "pointer" }} onClick={() => setSelectedCommittee(c as CommitteeWithMembers)}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
                  <div className="stat-icon" style={{ background: "rgba(99, 102, 241, 0.1)" }}><UserCog size={20} style={{ color: "var(--color-primary)" }} /></div>
                  <h3 style={{ fontWeight: 600 }}>{c.name}</h3>
                </div>
                {c.description && <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", marginBottom: "0.75rem" }}>{c.description}</p>}
                <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                  <Users size={14} /> {c.member_count || 0} members
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Committee Detail Modal */}
        {selectedCommittee && (
          <div className="modal-overlay" onClick={() => setSelectedCommittee(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "600px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem" }}>
                <div>
                  <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>{selectedCommittee.name}</h2>
                  {selectedCommittee.description && (
                    <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem", marginTop: "0.25rem" }}>{selectedCommittee.description}</p>
                  )}
                </div>
                <button className="btn-secondary" style={{ padding: "6px" }} onClick={() => setSelectedCommittee(null)}><X size={16} /></button>
              </div>

              <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
                {myMembership?.is_member ? (
                  <span className={`badge ${getRoleBadgeColor(myMembership.role_in_committee || "member")}`} style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    {myMembership.role_in_committee}
                  </span>
                ) : (
                  <button className="btn-primary" style={{ padding: "6px 12px", fontSize: "0.8125rem" }} onClick={() => joinMutation.mutate()}>
                    Join Committee
                  </button>
                )}
                {canManage && (
                  <button className="btn-secondary" style={{ padding: "6px 12px", fontSize: "0.8125rem" }} onClick={() => setShowAddMember(true)}>
                    <UserPlus size={12} /> Add Member
                  </button>
                )}
              </div>

              <h4 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.75rem" }}>Members ({members?.length || 0})</h4>
              <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                {members?.map((m) => (
                  <div key={m.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.75rem", borderBottom: "1px solid var(--color-border)" }}>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>{m.user_name}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{m.user_email}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      {canManage ? (
                        <select
                          className="input-field"
                          style={{ padding: "4px 8px", fontSize: "0.75rem", width: "auto" }}
                          value={m.role_in_committee}
                          onChange={(e) => updateRoleMutation.mutate({ cmId: m.id, role: e.target.value })}
                        >
                          <option value="secretary">Secretary</option>
                          <option value="treasury">Treasury</option>
                          <option value="member">Member</option>
                        </select>
                      ) : (
                        <span className={`badge ${getRoleBadgeColor(m.role_in_committee)}`}>{m.role_in_committee}</span>
                      )}
                      {(m.user_id !== currentUser?.id && canManage) && (
                        <button
                          className="btn-secondary"
                          style={{ padding: "4px", color: "var(--color-error)" }}
                          onClick={() => removeMemberMutation.mutate(m.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                      {m.user_id === currentUser?.id && myMembership?.role_in_committee !== "chair" && (
                        <button
                          className="btn-secondary"
                          style={{ padding: "4px", color: "var(--color-text-secondary)" }}
                          onClick={() => removeMemberMutation.mutate(m.id)}
                          title="Leave committee"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {!members?.length && (
                  <div style={{ textAlign: "center", padding: "2rem", color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                    No members yet
                  </div>
                )}
              </div>

              {canManage && (
                <div style={{ marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid var(--color-border)" }}>
                  <button
                    className="btn-secondary"
                    style={{ padding: "6px 12px", fontSize: "0.8125rem", color: "var(--color-error)" }}
                    onClick={() => {
                      if (confirm("Delete this committee?")) {
                        deleteCommitteeMutation.mutate();
                      }
                    }}
                  >
                    <Trash2 size={12} /> Delete Committee
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Create Committee Modal */}
        {showCreate && (
          <div className="modal-overlay" onClick={() => setShowCreate(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "400px" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "1.25rem" }}>Create Committee</h2>
              <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
                <div style={{ marginBottom: "1rem" }}>
                  <label className="label">Committee Name *</label>
                  <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div style={{ marginBottom: "1.5rem" }}>
                  <label className="label">Description</label>
                  <textarea className="input-field" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
                    {createMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Create"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Member Modal */}
        {showAddMember && (
          <div className="modal-overlay" onClick={() => setShowAddMember(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "400px" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "1.25rem" }}>Add Member</h2>
              <div style={{ marginBottom: "1rem" }}>
                <input
                  className="input-field"
                  placeholder="Search by name or email..."
                  value={searchEmail}
                  onChange={(e) => setSearchEmail(e.target.value)}
                />
              </div>
              <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                {nonMembers
                  .filter((m: any) =>
                    !searchEmail ||
                    m.name.toLowerCase().includes(searchEmail.toLowerCase()) ||
                    m.email.toLowerCase().includes(searchEmail.toLowerCase())
                  )
                  .map((m: any) => (
                    <div
                      key={m.id}
                      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.75rem", borderBottom: "1px solid var(--color-border)" }}
                    >
                      <div>
                        <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>{m.name}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{m.email}</div>
                      </div>
                      <button className="btn-secondary" style={{ padding: "6px 12px", fontSize: "0.75rem" }} onClick={() => addMemberMutation.mutate(m.id)}>
                        <UserPlus size={12} /> Add
                      </button>
                    </div>
                  ))}
                {nonMembers.filter((m: any) =>
                  !searchEmail ||
                  m.name.toLowerCase().includes(searchEmail.toLowerCase()) ||
                  m.email.toLowerCase().includes(searchEmail.toLowerCase())
                ).length === 0 && (
                  <div style={{ textAlign: "center", padding: "2rem", color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                    {searchEmail ? "No matching members found" : "All church members are already in this committee"}
                  </div>
                )}
              </div>
              <div style={{ marginTop: "1rem", display: "flex", justifyContent: "flex-end" }}>
                <button className="btn-secondary" onClick={() => setShowAddMember(false)}>Done</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
