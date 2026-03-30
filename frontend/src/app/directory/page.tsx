"use client";

import React from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { BookUser, Search, Phone, Edit, Users } from "lucide-react";
import { getInitials } from "@/lib/utils";
import type { Member, DirectoryFamily, PaginatedResponse } from "@/types";
import RoleManagementModal from "@/components/role-management-modal";

export default function DirectoryPage() {
  const { currentChurch, user: currentUser } = useAuth();
  const [search, setSearch] = React.useState("");
  const [familyFilter, setFamilyFilter] = React.useState<string>("");
  const [page, setPage] = React.useState(1);
  const [selectedMember, setSelectedMember] = React.useState<Member | null>(null);

  const canManageRoles = currentUser && ["Super Admin", "Church Admin", "Priest"].includes(currentUser.role || "");

  const { data: families } = useQuery<DirectoryFamily[]>({
    queryKey: ["families", currentChurch?.id],
    queryFn: () => api.get(`/api/churches/${currentChurch?.id}/families`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  const { data, isLoading } = useQuery<PaginatedResponse<Member>>({
    queryKey: ["directory", currentChurch?.id, page, search, familyFilter],
    queryFn: () => api.get(`/api/churches/${currentChurch?.id}/members`, { 
      params: { page, per_page: 20, search: search || undefined, family_name: familyFilter || undefined } 
    }).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Directory</h1>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
              {data?.total ?? 0} members in directory
            </p>
          </div>
        </div>

        {/* Filters */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
          <div style={{ position: "relative", flex: "1 1 300px", maxWidth: "400px" }}>
            <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-secondary)" }} />
            <input
              className="input-field"
              style={{ paddingLeft: "40px" }}
              placeholder="Search by name, email, or family..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>

          <div style={{ position: "relative", flex: "1 1 200px", maxWidth: "250px" }}>
            <select
              className="input-field"
              value={familyFilter}
              onChange={(e) => { setFamilyFilter(e.target.value); setPage(1); }}
              style={{ paddingLeft: "12px", cursor: "pointer" }}
            >
              <option value="">All Families</option>
              {families?.map((family) => (
                <option key={family.id} value={family.name}>
                  {family.name} ({family.member_count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {[1, 2, 3, 4, 5].map((i) => (<div key={i} className="skeleton" style={{ height: "60px", borderRadius: "8px" }} />))}
          </div>
        ) : !data?.items?.length ? (
          <div className="empty-state"><BookUser size={40} /><p>No members found</p></div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: "hidden" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Family</th>
                  <th>Role</th>
                  <th>Contact</th>
                  <th>Occupation</th>
                  {canManageRoles && <th style={{ textAlign: "right" }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                        <div className="avatar avatar-sm">{getInitials(member.name)}</div>
                        <div>
                          <div style={{ fontWeight: 500 }}>{member.name}</div>
                          <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{member.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {member.family_name ? (
                        <span style={{ display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                          <Users size={12} /> {member.family_name}
                        </span>
                      ) : (
                        <span style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", opacity: 0.5 }}>—</span>
                      )}
                    </td>
                    <td><span className="badge badge-primary">{member.role || "Member"}</span></td>
                    <td style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                      {member.phone && <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}><Phone size={12} /> {member.phone}</div>}
                    </td>
                    <td style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                      {member.profile?.occupation || "—"}
                    </td>
                    {canManageRoles && (
                      <td style={{ textAlign: "right" }}>
                        <button 
                          className="btn-secondary" 
                          style={{ padding: "6px 12px", fontSize: "0.75rem", display: "inline-flex", gap: "6px" }}
                          onClick={() => setSelectedMember(member)}
                        >
                          <Edit size={12} /> Edit Role
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Role Modal */}
        {selectedMember && (
          <RoleManagementModal 
            member={selectedMember} 
            onClose={() => setSelectedMember(null)} 
          />
        )}

        {/* Pagination */}
        {data && data.total > 20 && (
          <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginTop: "1.5rem" }}>
            <button className="btn-secondary" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>Previous</button>
            <span style={{ padding: "0.625rem 1rem", fontSize: "0.875rem", color: "var(--color-text-secondary)" }}>
              Page {page} of {Math.ceil(data.total / 20)}
            </span>
            <button className="btn-secondary" onClick={() => setPage(page + 1)} disabled={page * 20 >= data.total}>Next</button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
