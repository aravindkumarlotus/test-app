"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { ArrowLeft, Users, Phone, Mail, User } from "lucide-react";

interface FamilyMember {
  id: number;
  user_id: number;
  user_name: string | null;
  family_name: string | null;
  phone: string | null;
  email: string | null;
  relationship_type: string | null;
}

interface Family {
  id: number;
  name: string;
  church_id: number;
  created_at: string | null;
  members: FamilyMember[];
  member_count: number;
}

export default function FamilyProfilePage() {
  const params = useParams();
  const router = useRouter();
  const { currentChurch } = useAuth();
  const familyId = params.familyId as string;

  const { data: family, isLoading, error } = useQuery<Family>({
    queryKey: ["family", currentChurch?.id, familyId],
    queryFn: async () => {
      const { data } = await api.get(`/api/families/${currentChurch?.id}/${familyId}`);
      return data;
    },
    enabled: !!currentChurch?.id && !!familyId,
  });

  if (isLoading) {
    return (
      <AppLayout>
        <div style={{ display: "flex", justifyContent: "center", padding: "3rem" }}>
          <div className="animate-spin" style={{ width: "40px", height: "40px", border: "3px solid var(--color-border)", borderTopColor: "var(--color-primary)", borderRadius: "50%" }} />
        </div>
      </AppLayout>
    );
  }

  if (error || !family) {
    return (
      <AppLayout>
        <div style={{ maxWidth: "600px", margin: "0 auto", padding: "2rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1rem" }}>Family Not Found</h1>
          <p style={{ color: "var(--color-text-secondary)", marginBottom: "1.5rem" }}>
            The family you're looking for doesn't exist or you don't have permission to view it.
          </p>
          <button className="btn-primary" onClick={() => router.back()}>
            Go Back
          </button>
        </div>
      </AppLayout>
    );
  }

  const getRelationshipLabel = (relationship: string | null) => {
    if (!relationship) return "Family Member";
    const labels: Record<string, string> = {
      head: "Family Head",
      spouse: "Spouse",
      child: "Child",
      parent: "Parent",
      sibling: "Sibling",
      relative: "Relative",
    };
    return labels[relationship] || relationship;
  };

  const getRelationshipBadgeColor = (relationship: string | null) => {
    if (!relationship) return "var(--color-text-secondary)";
    if (relationship === "head") return "var(--color-primary)";
    if (relationship === "spouse") return "var(--color-success)";
    if (relationship === "child") return "var(--color-info)";
    return "var(--color-text-secondary)";
  };

  return (
    <AppLayout>
      <div style={{ maxWidth: "800px", margin: "0 auto", padding: "1rem" }}>
        <button
          onClick={() => router.back()}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            background: "none",
            border: "none",
            color: "var(--color-text-secondary)",
            cursor: "pointer",
            padding: "0.5rem 0",
            marginBottom: "1rem",
          }}
        >
          <ArrowLeft size={18} />
          Back to Directory
        </button>

        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
            <div
              style={{
                width: "60px",
                height: "60px",
                borderRadius: "12px",
                background: "var(--color-primary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Users size={30} style={{ color: "white" }} />
            </div>
            <div>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.25rem" }}>
                {family.name}
              </h1>
              <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                {family.member_count} {family.member_count === 1 ? "member" : "members"}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem", color: "var(--color-text-secondary)" }}>
            Family Members
          </h2>

          <div style={{ display: "grid", gap: "1rem" }}>
            {family.members.map((member) => (
              <div
                key={member.id}
                onClick={() => router.push(`/members/${member.user_id}`)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  padding: "1rem",
                  background: "rgba(255,255,255,0.05)",
                  borderRadius: "12px",
                  cursor: "pointer",
                  transition: "background 0.2s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(255,255,255,0.1)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                }}
              >
                <div
                  className="avatar"
                  style={{
                    width: "48px",
                    height: "48px",
                    fontSize: "1.25rem",
                    background: getRelationshipBadgeColor(member.relationship_type),
                  }}
                >
                  {member.user_name?.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "?"}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                    <span style={{ fontWeight: 600 }}>
                      {member.user_name}
                      {member.family_name && <span style={{ fontWeight: 400 }}> {member.family_name}</span>}
                    </span>
                    <span
                      style={{
                        fontSize: "0.75rem",
                        padding: "0.125rem 0.5rem",
                        borderRadius: "9999px",
                        background: `${getRelationshipBadgeColor(member.relationship_type)}20`,
                        color: getRelationshipBadgeColor(member.relationship_type),
                        fontWeight: 500,
                      }}
                    >
                      {getRelationshipLabel(member.relationship_type)}
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "1rem", fontSize: "0.875rem", color: "var(--color-text-secondary)" }}>
                    {member.email && (
                      <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        <Mail size={12} />
                        {member.email}
                      </span>
                    )}
                    {member.phone && (
                      <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        <Phone size={12} />
                        {member.phone}
                      </span>
                    )}
                  </div>
                </div>

                <User size={18} style={{ color: "var(--color-text-secondary)" }} />
              </div>
            ))}
          </div>

          {family.members.length === 0 && (
            <div style={{ textAlign: "center", padding: "2rem", color: "var(--color-text-secondary)" }}>
              No members in this family yet.
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
