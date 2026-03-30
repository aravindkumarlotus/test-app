"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Shield, X, Loader2 } from "lucide-react";
import api from "@/lib/api";
import type { Member } from "@/types";
import { useAuth } from "@/providers/auth-provider";

interface RoleManagementModalProps {
  member: Member;
  onClose: () => void;
}

const AVAILABLE_ROLES = ["Church Admin", "Priest", "Committee Member", "Member"];

export default function RoleManagementModal({ member, onClose }: RoleManagementModalProps) {
  const { currentChurch } = useAuth();
  const queryClient = useQueryClient();
  const [selectedRole, setSelectedRole] = useState(member.role || "Member");

  const mutation = useMutation({
    mutationFn: async (role: string) => {
      await api.put(`/api/churches/${currentChurch?.id}/members/${member.id}/role?role_name=${encodeURIComponent(role)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members", currentChurch?.id] });
      onClose();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRole !== member.role) {
      mutation.mutate(selectedRole);
    } else {
      onClose();
    }
  };

  return (
    <div className="modal-overlay">
      <div className="card" style={{ width: "100%", maxWidth: "400px", position: "relative" }}>
        <button
          onClick={onClose}
          style={{ position: "absolute", top: "16px", right: "16px", background: "none", border: "none", color: "var(--color-text-secondary)", cursor: "pointer" }}
        >
          <X size={20} />
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
          <div style={{ background: "rgba(99, 102, 241, 0.1)", padding: "10px", borderRadius: "8px", color: "var(--color-primary)" }}>
            <Shield size={24} />
          </div>
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Manage Role</h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>{member.name}</p>
          </div>
        </div>

        {mutation.isError && (
          <div className="alert alert-error" style={{ marginBottom: "16px" }}>
            Failed to update role. You may not have permission.
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Assign Role</label>
            <select
              className="input-field"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              disabled={mutation.isPending}
            >
              {AVAILABLE_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <p style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)", marginTop: "8px" }}>
              Admins and Priests have elevated permissions to manage members and content.
            </p>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}>
            <button type="button" className="btn-secondary" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={mutation.isPending || selectedRole === member.role}>
              {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
