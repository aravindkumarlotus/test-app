"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { ArrowLeft, Mail, Phone, MapPin, Briefcase, Cake, Heart, Calendar, Users, Building } from "lucide-react";

interface PublicProfile {
  id: number;
  user_id: number;
  church_id: number;
  church_name: string;
  name: string;
  family_name: string | null;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  address: string | null;
  occupation: string | null;
  date_of_birth: string | null;
  marital_status: string | null;
  anniversary_date: string | null;
  notes: string | null;
  family: {
    id: number;
    name: string;
  } | null;
  family_other_members: {
    user_id: number;
    name: string;
    relationship: string | null;
  }[];
}

export default function MemberProfilePage() {
  const params = useParams();
  const router = useRouter();
  const { currentChurch } = useAuth();
  const userId = params.userId as string;

  const { data: profile, isLoading, error } = useQuery<PublicProfile>({
    queryKey: ["member-profile", currentChurch?.id, userId],
    queryFn: async () => {
      const { data } = await api.get(`/api/members/${currentChurch?.id}/profile/${userId}`);
      return data;
    },
    enabled: !!currentChurch?.id && !!userId,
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

  if (error || !profile) {
    return (
      <AppLayout>
        <div style={{ maxWidth: "600px", margin: "0 auto", padding: "2rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1rem" }}>Profile Not Found</h1>
          <p style={{ color: "var(--color-text-secondary)", marginBottom: "1.5rem" }}>
            The member profile you're looking for doesn't exist or you don't have permission to view it.
          </p>
          <button className="btn-primary" onClick={() => router.back()}>
            Go Back
          </button>
        </div>
      </AppLayout>
    );
  }

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const avatarUrl = profile.avatar_url
    ? (profile.avatar_url.startsWith("http") ? profile.avatar_url : `${API_URL}${profile.avatar_url}`)
    : null;

  return (
    <AppLayout>
      <div style={{ maxWidth: "700px", margin: "0 auto", padding: "1rem" }}>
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
          <div style={{ display: "flex", alignItems: "center", gap: "1.5rem", marginBottom: "1.5rem" }}>
            <div
              className="avatar avatar-xl"
              style={{
                width: "100px",
                height: "100px",
                fontSize: "2.5rem",
                background: avatarUrl ? "transparent" : undefined,
                overflow: "hidden",
              }}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={profile.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                profile.name?.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "?"
              )}
            </div>
            <div>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.25rem" }}>
                {profile.name}
                {profile.family_name && <span style={{ fontWeight: 400, color: "var(--color-text-secondary)" }}> {profile.family_name}</span>}
              </h1>
              <p style={{ color: "var(--color-text-secondary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Building size={14} />
                {profile.church_name}
              </p>
            </div>
          </div>

          <div style={{ display: "grid", gap: "1rem" }}>
            {profile.occupation && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <Briefcase size={18} style={{ color: "var(--color-text-secondary)" }} />
                <span>{profile.occupation}</span>
              </div>
            )}

            {profile.email && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <Mail size={18} style={{ color: "var(--color-text-secondary)" }} />
                <a href={`mailto:${profile.email}`} style={{ color: "var(--color-primary)" }}>
                  {profile.email}
                </a>
              </div>
            )}

            {profile.phone && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <Phone size={18} style={{ color: "var(--color-text-secondary)" }} />
                <a href={`tel:${profile.phone}`} style={{ color: "var(--color-primary)" }}>
                  {profile.phone}
                </a>
              </div>
            )}

            {profile.address && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <MapPin size={18} style={{ color: "var(--color-text-secondary)" }} />
                <span>{profile.address}</span>
              </div>
            )}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
          {profile.date_of_birth && (
            <div className="card">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem", color: "var(--color-text-secondary)" }}>
                <Cake size={16} />
                Date of Birth
              </div>
              <div style={{ fontWeight: 600 }}>
                {new Date(profile.date_of_birth).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </div>
            </div>
          )}

          {profile.marital_status && (
            <div className="card">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem", color: "var(--color-text-secondary)" }}>
                <Heart size={16} />
                Marital Status
              </div>
              <div style={{ fontWeight: 600 }}>
                {profile.marital_status === "married" ? "Married" : "Single"}
                {profile.marital_status === "married" && profile.anniversary_date && (
                  <span style={{ color: "var(--color-text-secondary)", fontWeight: 400 }}>
                    {" "}({new Date(profile.anniversary_date).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })})
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {profile.family && (
          <div className="card" style={{ marginBottom: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
              <Users size={18} />
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Family</h2>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
              <span style={{ color: "var(--color-text-secondary)" }}>Family Name</span>
              <span style={{ fontWeight: 600 }}>{profile.family.name}</span>
            </div>

            {profile.family_other_members.length > 0 && (
              <div>
                <span style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>Other Family Members</span>
                <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.5rem" }}>
                  {profile.family_other_members.map((member) => (
                    <div
                      key={member.user_id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.75rem",
                        background: "rgba(255,255,255,0.05)",
                        borderRadius: "8px",
                      }}
                    >
                      <span>{member.name}</span>
                      <span style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                        {member.relationship || "Family Member"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {profile.notes && (
          <div className="card">
            <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem", color: "var(--color-text-secondary)" }}>
              Notes
            </h2>
            <p style={{ whiteSpace: "pre-wrap" }}>{profile.notes}</p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
