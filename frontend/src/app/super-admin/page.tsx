"use client";

import React, { useState, useEffect } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import {
  ShieldCheck, Building, Users, LayoutGrid, Plus, Settings, Trash2, Edit2,
  UserCog, UserX, UserCheck, ChevronRight, Loader2, X, Check, Copy, Search,
  BarChart3, RefreshCw, MoreVertical, UserPlus, Shield, Crown
} from "lucide-react";
import { useRouter } from "next/navigation";

interface PlatformStats {
  total_churches: number;
  total_users: number;
  total_committees: number;
}

interface Church {
  id: number;
  name: string;
  location?: string;
  diocese?: string;
  invite_code: string;
  member_count: number;
  committee_count: number;
}

interface Committee {
  id: number;
  church_id: number;
  church_name: string;
  name: string;
  description?: string;
  member_count: number;
}

interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  is_active: boolean;
  is_superadmin: boolean;
  churches: { church_id: number; church_name: string; role: string }[];
  created_at?: string;
}

interface Role {
  id: number;
  name: string;
}

type Tab = "overview" | "churches" | "committees" | "users";

const ROLES = ["Super Admin", "Church Admin", "Priest", "Committee Member", "Member"];

export default function SuperAdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (!loading && user && !user.is_superadmin) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  const { data: stats, isLoading: statsLoading } = useQuery<PlatformStats>({
    queryKey: ["admin-stats"],
    queryFn: () => api.get("/api/admin/stats").then((r) => r.data),
    enabled: !!user?.is_superadmin,
  });

  if (loading || !user?.is_superadmin) {
    return (
      <AppLayout>
        <div style={{ display: "flex", justifyContent: "center", padding: "4rem" }}>
          <Loader2 className="animate-spin" size={32} />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <ShieldCheck size={28} style={{ color: "var(--color-primary)" }} />
              Controller Panel
            </h1>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
              Platform administration — manage churches, committees, and users.
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: "4px", marginBottom: "1.5rem", background: "var(--color-bg)", padding: "4px", borderRadius: "8px", width: "fit-content" }}>
          {(["overview", "churches", "committees", "users"] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: "8px 16px",
                borderRadius: "6px",
                border: "none",
                background: activeTab === tab ? "var(--color-primary)" : "transparent",
                color: activeTab === tab ? "white" : "var(--color-text-secondary)",
                cursor: "pointer",
                fontSize: "0.875rem",
                fontWeight: 500,
                textTransform: "capitalize",
              }}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === "overview" && <OverviewTab stats={stats} isLoading={statsLoading} />}
        {activeTab === "churches" && <ChurchesTab searchTerm={searchTerm} setSearchTerm={setSearchTerm} />}
        {activeTab === "committees" && <CommitteesTab searchTerm={searchTerm} setSearchTerm={setSearchTerm} />}
        {activeTab === "users" && <UsersTab searchTerm={searchTerm} setSearchTerm={setSearchTerm} />}
      </div>
    </AppLayout>
  );
}

function OverviewTab({ stats, isLoading }: { stats?: PlatformStats; isLoading: boolean }) {
  if (isLoading) {
    return <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><Loader2 className="animate-spin" /></div>;
  }

  const statCards = [
    { label: "Total Churches", value: stats?.total_churches || 0, icon: Building, color: "#3b82f6" },
    { label: "Total Users", value: stats?.total_users || 0, icon: Users, color: "#10b981" },
    { label: "Total Committees", value: stats?.total_committees || 0, icon: LayoutGrid, color: "#f59e0b" },
  ];

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem" }}>
        {statCards.map((card) => (
          <div key={card.label} className="stat-card" style={{ borderLeft: `4px solid ${card.color}` }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div className="stat-value" style={{ fontSize: "2rem" }}>{card.value}</div>
                <div className="stat-label">{card.label}</div>
              </div>
              <card.icon size={32} style={{ color: card.color, opacity: 0.5 }} />
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: "1.5rem" }}>
        <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem" }}>Quick Actions</h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <QuickAction icon={Building} label="Provision Church" color="#3b82f6" />
          <QuickAction icon={LayoutGrid} label="View All Committees" color="#10b981" />
          <QuickAction icon={Users} label="Manage Users" color="#f59e0b" />
        </div>
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, color }: { icon: any; label: string; color: string }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      gap: "0.5rem",
      padding: "0.75rem 1rem",
      background: `${color}10`,
      borderRadius: "8px",
      color: color,
      fontWeight: 500,
      fontSize: "0.875rem",
    }}>
      <Icon size={18} />
      {label}
    </div>
  );
}

function ChurchesTab({ searchTerm, setSearchTerm }: { searchTerm: string; setSearchTerm: (v: string) => void }) {
  const queryClient = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState<Church | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<Church | null>(null);
  const [showMembersModal, setShowMembersModal] = useState<number | null>(null);

  const { data: churches, isLoading } = useQuery<Church[]>({
    queryKey: ["admin-churches"],
    queryFn: () => api.get("/api/admin/churches").then((r) => r.data),
  });

  const filteredChurches = churches?.filter((c) =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.location?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/api/admin/churches/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-churches"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      setShowDeleteModal(null);
    },
  });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", gap: "1rem", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: "1", maxWidth: "300px" }}>
          <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-secondary)" }} />
          <input
            className="input-field"
            placeholder="Search churches..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ paddingLeft: "36px", width: "100%" }}
          />
        </div>
        <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
          <Plus size={16} /> Provision Church
        </button>
      </div>

      {isLoading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><Loader2 className="animate-spin" /></div>
      ) : !filteredChurches?.length ? (
        <div className="empty-state"><Building size={40} /><p>No churches found</p></div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "1rem" }}>
          {filteredChurches.map((church) => (
            <div key={church.id} className="card" style={{ padding: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                <div>
                  <h3 style={{ fontWeight: 600, fontSize: "1rem", marginBottom: "0.25rem" }}>{church.name}</h3>
                  <p style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{church.location || "No location"}</p>
                </div>
                <div style={{ display: "flex", gap: "4px" }}>
                  <button className="btn-icon" onClick={() => setShowEditModal(church)} title="Edit">
                    <Edit2 size={14} />
                  </button>
                  <button className="btn-icon btn-danger" onClick={() => setShowDeleteModal(church)} title="Delete">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: "1rem", marginBottom: "0.75rem", fontSize: "0.8125rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", color: "var(--color-text-secondary)" }}>
                  <Users size={14} /> {church.member_count} members
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", color: "var(--color-text-secondary)" }}>
                  <LayoutGrid size={14} /> {church.committee_count} committees
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="badge badge-secondary" style={{ fontFamily: "monospace", fontSize: "0.75rem" }}>
                  {church.invite_code}
                </span>
                <button
                  className="btn-secondary"
                  style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                  onClick={() => setShowMembersModal(church.id)}
                >
                  <UserCog size={12} /> Members
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && <CreateChurchModal onClose={() => setShowCreateModal(false)} />}
      {showEditModal && <EditChurchModal church={showEditModal} onClose={() => setShowEditModal(null)} />}
      {showDeleteModal && <DeleteChurchModal church={showDeleteModal} onClose={() => setShowDeleteModal(null)} mutation={deleteMutation} />}
      {showMembersModal && <ChurchMembersModal churchId={showMembersModal} onClose={() => setShowMembersModal(null)} />}
    </div>
  );
}

function CreateChurchModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [diocese, setDiocese] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const mutation = useMutation({
    mutationFn: () => api.post("/api/admin/churches", { name, location, diocese, phone, email }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-churches"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      onClose();
    },
  });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="card" style={{ width: "100%", maxWidth: "480px" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Provision New Church</h2>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="form-group">
          <label className="form-label">Church Name *</label>
          <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="St. Mary's Parish" />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <div className="form-group">
            <label className="form-label">Location</label>
            <input className="input-field" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, State" />
          </div>
          <div className="form-group">
            <label className="form-label">Diocese</label>
            <input className="input-field" value={diocese} onChange={(e) => setDiocese(e.target.value)} placeholder="Diocese name" />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input className="input-field" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 234 567 8900" />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="input-field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="church@example.com" />
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "1.5rem" }}>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => mutation.mutate()} disabled={!name || mutation.isPending}>
            {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Provision"}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditChurchModal({ church, onClose }: { church: Church; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(church.name);
  const [location, setLocation] = useState(church.location || "");
  const [diocese, setDiocese] = useState(church.diocese || "");

  const mutation = useMutation({
    mutationFn: () => api.put(`/api/admin/churches/${church.id}`, { name, location, diocese }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-churches"] });
      onClose();
    },
  });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="card" style={{ width: "100%", maxWidth: "480px" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Edit Church</h2>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="form-group">
          <label className="form-label">Church Name *</label>
          <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="form-group">
          <label className="form-label">Location</label>
          <input className="input-field" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>

        <div className="form-group">
          <label className="form-label">Diocese</label>
          <input className="input-field" value={diocese} onChange={(e) => setDiocese(e.target.value)} />
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "1.5rem" }}>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => mutation.mutate()} disabled={!name || mutation.isPending}>
            {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteChurchModal({ church, onClose, mutation }: { church: Church; onClose: () => void; mutation: any }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="card" style={{ width: "100%", maxWidth: "400px" }} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.5rem", color: "#ef4444" }}>Delete Church</h2>
        <p style={{ color: "var(--color-text-secondary)", marginBottom: "1rem" }}>
          Are you sure you want to delete <strong>{church.name}</strong>? This will remove all members, committees, and data associated with this church.
        </p>
        <p style={{ fontSize: "0.875rem", color: "#ef4444", marginBottom: "1.5rem" }}>
          This action cannot be undone.
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-danger" onClick={() => mutation.mutate(church.id)} disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Delete Church"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ChurchMembersModal({ churchId, onClose }: { churchId: number; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [selectedMember, setSelectedMember] = useState<any>(null);

  const { data: members, isLoading } = useQuery({
    queryKey: ["admin-church-members", churchId],
    queryFn: () => api.get(`/api/admin/churches/${churchId}/members`).then((r) => r.data),
  });

  const { data: roles } = useQuery<Role[]>({
    queryKey: ["admin-roles"],
    queryFn: () => api.get("/api/admin/roles").then((r) => r.data),
  });

  const removeMutation = useMutation({
    mutationFn: (userId: number) => api.delete(`/api/admin/users/${userId}/church/${churchId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-church-members", churchId] });
      queryClient.invalidateQueries({ queryKey: ["admin-churches"] });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: string }) =>
      api.put(`/api/admin/users/${userId}/role`, { church_id: churchId, role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-church-members", churchId] });
      setSelectedMember(null);
    },
  });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="card" style={{ width: "100%", maxWidth: "600px", maxHeight: "80vh", overflow: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Church Members</h2>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><Loader2 className="animate-spin" /></div>
        ) : !members?.length ? (
          <p style={{ color: "var(--color-text-secondary)", textAlign: "center", padding: "1rem" }}>No members found</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {members.map((member: any) => (
              <div
                key={member.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.75rem",
                  background: "var(--color-bg)",
                  borderRadius: "8px",
                }}
              >
                <div>
                  <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>{member.name}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{member.email}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span className={`badge ${member.role === "Priest" ? "badge-primary" : member.role === "Church Admin" ? "badge-success" : "badge-secondary"}`}>
                    {member.role}
                  </span>
                  {selectedMember?.id === member.id ? (
                    <select
                      className="input-field"
                      style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                      value={selectedMember.newRole}
                      onChange={(e) => setSelectedMember({ ...selectedMember, newRole: e.target.value })}
                    >
                      {roles?.map((r: Role) => (
                        <option key={r.id} value={r.name}>{r.name}</option>
                      ))}
                    </select>
                  ) : null}
                  <div style={{ display: "flex", gap: "4px" }}>
                    {selectedMember?.id === member.id ? (
                      <>
                        <button
                          className="btn-icon btn-success"
                          onClick={() => updateRoleMutation.mutate({ userId: member.id, role: selectedMember.newRole })}
                          title="Confirm"
                        >
                          <Check size={14} />
                        </button>
                        <button className="btn-icon" onClick={() => setSelectedMember(null)} title="Cancel">
                          <X size={14} />
                        </button>
                      </>
                    ) : (
                      <button
                        className="btn-icon"
                        onClick={() => setSelectedMember({ ...member, newRole: member.role })}
                        title="Change Role"
                      >
                        <UserCog size={14} />
                      </button>
                    )}
                    <button
                      className="btn-icon btn-danger"
                      onClick={() => removeMutation.mutate(member.id)}
                      title="Remove"
                    >
                      <UserX size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CommitteesTab({ searchTerm, setSearchTerm }: { searchTerm: string; setSearchTerm: (v: string) => void }) {
  const { data: committees, isLoading } = useQuery<Committee[]>({
    queryKey: ["admin-committees"],
    queryFn: () => api.get("/api/admin/committees").then((r) => r.data),
  });

  const filteredCommittees = committees?.filter((c) =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.church_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", gap: "1rem", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: "1", maxWidth: "300px" }}>
          <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-secondary)" }} />
          <input
            className="input-field"
            placeholder="Search committees..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ paddingLeft: "36px", width: "100%" }}
          />
        </div>
      </div>

      {isLoading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><Loader2 className="animate-spin" /></div>
      ) : !filteredCommittees?.length ? (
        <div className="empty-state"><LayoutGrid size={40} /><p>No committees found</p></div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Committee</th>
                <th>Church</th>
                <th>Members</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {filteredCommittees.map((committee) => (
                <tr key={committee.id}>
                  <td style={{ fontWeight: 500 }}>{committee.name}</td>
                  <td style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                    <Building size={12} style={{ marginRight: "4px", verticalAlign: "middle" }} />
                    {committee.church_name}
                  </td>
                  <td>
                    <span className="badge badge-secondary">{committee.member_count}</span>
                  </td>
                  <td style={{ color: "var(--color-text-secondary)", fontSize: "0.8125rem", maxWidth: "300px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {committee.description || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function UsersTab({ searchTerm, setSearchTerm }: { searchTerm: string; setSearchTerm: (v: string) => void }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const { data: usersData, isLoading } = useQuery({
    queryKey: ["admin-users", page, searchTerm],
    queryFn: () => api.get("/api/admin/users", { params: { page, per_page: 20, search: searchTerm } }).then((r) => r.data),
  });

  const { data: churches } = useQuery<Church[]>({
    queryKey: ["admin-churches"],
    queryFn: () => api.get("/api/admin/churches").then((r) => r.data),
  });

  const { data: roles } = useQuery<Role[]>({
    queryKey: ["admin-roles"],
    queryFn: () => api.get("/api/admin/roles").then((r) => r.data),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: number; isActive: boolean }) =>
      api.put(`/api/admin/users/${userId}/active`, null, { params: { is_active: isActive } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", gap: "1rem", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: "1", maxWidth: "300px" }}>
          <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-secondary)" }} />
          <input
            className="input-field"
            placeholder="Search users..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
            style={{ paddingLeft: "36px", width: "100%" }}
          />
        </div>
        <div style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)" }}>
          Total: {usersData?.total || 0} users
        </div>
      </div>

      {isLoading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}><Loader2 className="animate-spin" /></div>
      ) : !usersData?.items?.length ? (
        <div className="empty-state"><Users size={40} /><p>No users found</p></div>
      ) : (
        <>
          <div className="card" style={{ padding: 0, overflow: "hidden", marginBottom: "1rem" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Churches & Roles</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {usersData.items.map((user: User) => (
                  <tr key={user.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <div className="avatar avatar-sm">{user.name.charAt(0).toUpperCase()}</div>
                        <div>
                          <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>{user.name}</div>
                          {user.is_superadmin && <span className="badge badge-primary" style={{ fontSize: "0.625rem" }}><Crown size={10} /> Super Admin</span>}
                        </div>
                      </div>
                    </td>
                    <td style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>{user.email}</td>
                    <td>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem" }}>
                        {user.churches.length > 0 ? user.churches.map((c, i) => (
                          <span key={i} className="badge badge-secondary" style={{ fontSize: "0.6875rem" }}>
                            {c.church_name}: {c.role}
                          </span>
                        )) : (
                          <span style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>No church</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${user.is_active ? "badge-success" : "badge-danger"}`}>
                        {user.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: "4px" }}>
                        <button
                          className="btn-icon"
                          onClick={() => setSelectedUser(user)}
                          title="Manage Roles"
                        >
                          <UserCog size={14} />
                        </button>
                        {!user.is_superadmin && (
                          <button
                            className={`btn-icon ${user.is_active ? "btn-danger" : "btn-success"}`}
                            onClick={() => toggleActiveMutation.mutate({ userId: user.id, isActive: !user.is_active })}
                            title={user.is_active ? "Deactivate" : "Activate"}
                          >
                            {user.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {usersData.total > 20 && (
            <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem" }}>
              <button
                className="btn-secondary"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <span style={{ display: "flex", alignItems: "center", fontSize: "0.875rem" }}>
                Page {page} of {Math.ceil(usersData.total / 20)}
              </span>
              <button
                className="btn-secondary"
                disabled={page * 20 >= usersData.total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {selectedUser && (
        <ManageUserRolesModal
          user={selectedUser}
          churches={churches || []}
          roles={roles || []}
          onClose={() => setSelectedUser(null)}
        />
      )}
    </div>
  );
}

function ManageUserRolesModal({ user, churches, roles, onClose }: { user: User; churches: Church[]; roles: Role[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [userChurches, setUserChurches] = useState(user.churches);
  const [selectedChurch, setSelectedChurch] = useState<number | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>("");

  const addRoleMutation = useMutation({
    mutationFn: () => api.put(`/api/admin/users/${user.id}/role`, { church_id: selectedChurch, role: selectedRole }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setSelectedChurch(null);
      setSelectedRole("");
    },
  });

  const removeRoleMutation = useMutation({
    mutationFn: (churchId: number) => api.delete(`/api/admin/users/${user.id}/church/${churchId}`),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setUserChurches(userChurches.filter((c) => c.church_id !== variables));
    },
  });

  const availableChurches = churches.filter((c) => !userChurches.some((uc) => uc.church_id === c.id));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="card" style={{ width: "100%", maxWidth: "500px" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Manage User Roles</h2>
            <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)" }}>{user.name} ({user.email})</p>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div style={{ marginBottom: "1rem" }}>
          <h4 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.5rem" }}>Current Roles</h4>
          {userChurches.length === 0 ? (
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>No church roles assigned</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {userChurches.map((uc) => (
                <div key={uc.church_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.5rem", background: "var(--color-bg)", borderRadius: "6px" }}>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>{uc.church_name}</div>
                    <span className="badge badge-secondary" style={{ fontSize: "0.6875rem" }}>{uc.role}</span>
                  </div>
                  <button
                    className="btn-icon btn-danger"
                    onClick={() => removeRoleMutation.mutate(uc.church_id)}
                    title="Remove"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ borderTop: "1px solid var(--color-border)", paddingTop: "1rem" }}>
          <h4 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.5rem" }}>Add Role</h4>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <select
              className="input-field"
              style={{ flex: 1, minWidth: "150px" }}
              value={selectedChurch || ""}
              onChange={(e) => setSelectedChurch(Number(e.target.value) || null)}
            >
              <option value="">Select Church</option>
              {availableChurches.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              className="input-field"
              style={{ flex: 1, minWidth: "150px" }}
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              <option value="">Select Role</option>
              {roles.filter((r) => r.name !== "Super Admin").map((r) => (
                <option key={r.id} value={r.name}>{r.name}</option>
              ))}
            </select>
            <button
              className="btn-primary"
              disabled={!selectedChurch || !selectedRole || addRoleMutation.isPending}
              onClick={() => addRoleMutation.mutate()}
            >
              {addRoleMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            </button>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1.5rem" }}>
          <button className="btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
