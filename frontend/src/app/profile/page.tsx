"use client";

import React, { useState, useRef, useMemo } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Save, Loader2, Camera, User, Mail, Phone, MapPin, Briefcase, Cake, Heart, Calendar, FileText } from "lucide-react";
import type { MemberProfile } from "@/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface ProfileForm {
  name: string;
  family_name: string;
  phone: string;
  address: string;
  occupation: string;
  date_of_birth: string;
  marital_status: "single" | "married" | "";
  anniversary_date: string;
  notes: string;
}

export default function ProfilePage() {
  const { user, refreshUser, currentChurch } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const churchId = currentChurch?.id;

  const { data: profile } = useQuery<MemberProfile>({
    queryKey: ["profile", churchId],
    queryFn: async () => {
      const { data } = await api.get(`/api/members/${churchId}/profile`);
      return data;
    },
    enabled: !!churchId,
  });

  const initialForm = useMemo<ProfileForm>(() => ({
    name: user?.name || "",
    family_name: user?.family_name || "",
    phone: user?.phone || "",
    address: profile?.address || "",
    occupation: profile?.occupation || "",
    date_of_birth: profile?.date_of_birth || "",
    marital_status: (profile?.marital_status as "single" | "married") || "",
    anniversary_date: profile?.anniversary_date || "",
    notes: profile?.notes || "",
  }), [user?.name, user?.family_name, user?.phone, profile]);

  const [form, setForm] = useState<ProfileForm>(initialForm);

  const avatarUrl = user?.avatar_url
    ? (user.avatar_url.startsWith("http") ? user.avatar_url : `${API_URL}${user.avatar_url}`)
    : null;

  const displayAvatar = avatarPreview || avatarUrl;

  const updateUserMutation = useMutation({
    mutationFn: () => api.put("/api/users/me", { name: form.name, family_name: form.family_name || null, phone: form.phone || null }),
    onSuccess: () => { refreshUser(); },
    onError: () => { setError("Failed to update basic info"); },
  });

  const updateProfileMutation = useMutation({
    mutationFn: () => {
      if (!churchId) {
        return Promise.reject(new Error("No church selected"));
      }
      const payload: Record<string, string | null> = {
        address: form.address || null,
        occupation: form.occupation || null,
        marital_status: form.marital_status || null,
        notes: form.notes || null,
      };
      if (form.date_of_birth) {
        payload.date_of_birth = form.date_of_birth;
      }
      if (form.marital_status === "married" && form.anniversary_date) {
        payload.anniversary_date = form.anniversary_date;
      }
      return api.put(`/api/members/${churchId}/profile`, payload);
    },
    onSuccess: () => { setSuccess(true); setError(""); setTimeout(() => setSuccess(false), 3000); },
    onError: (err: { response?: { data?: { detail?: string | unknown[] } } }) => {
      const detail = err.response?.data?.detail;
      if (typeof detail === "string") {
        setError(detail);
      } else if (Array.isArray(detail) && detail.length > 0) {
        const firstError = detail[0] as { msg?: string };
        if (firstError && typeof firstError === "object" && firstError.msg) {
          setError(firstError.msg);
        } else {
          setError("Failed to update profile");
        }
      } else {
        setError("Failed to update profile");
      }
    },
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post("/api/users/me/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
    onSuccess: (data: { avatar_url: string }) => {
      setAvatarPreview(`${API_URL}${data.avatar_url}`);
      setUploadSuccess(true);
      refreshUser();
      setTimeout(() => setUploadSuccess(false), 3000);
    },
    onError: () => { setError("Failed to upload avatar"); },
  });

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("File too large. Maximum size is 5MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => { setAvatarPreview(reader.result as string); };
      reader.readAsDataURL(file);
      uploadAvatarMutation.mutate(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!churchId) {
      setError("Please select or join a church first to update your profile.");
      return;
    }
    updateUserMutation.mutate();
    updateProfileMutation.mutate();
  };

  const isPending = updateUserMutation.isPending || updateProfileMutation.isPending;

  return (
    <AppLayout>
      <div className="animate-fade-in" style={{ maxWidth: "640px" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem" }}>Profile</h1>

        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1.5rem", marginBottom: "1.5rem" }}>
            <div style={{ position: "relative" }}>
              <div
                className="avatar avatar-lg"
                style={{
                  width: "80px",
                  height: "80px",
                  fontSize: "1.75rem",
                  background: displayAvatar ? "transparent" : undefined,
                  overflow: "hidden",
                }}
              >
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt="Avatar"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  user?.name?.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "?"
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  position: "absolute",
                  bottom: "-4px",
                  right: "-4px",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  background: "var(--color-primary)",
                  border: "2px solid var(--color-bg-card)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  color: "white",
                }}
              >
                <Camera size={14} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                onChange={handleAvatarChange}
                style={{ display: "none" }}
              />
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: "1.25rem" }}>{user?.name}</div>
              <div style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>{user?.email}</div>
              {uploadSuccess && <div style={{ color: "var(--color-success)", fontSize: "0.75rem", marginTop: "0.25rem" }}>Avatar updated!</div>}
            </div>
          </div>
        </div>

        {success && (
          <div style={{ background: "rgba(34, 197, 94, 0.1)", border: "1px solid rgba(34, 197, 94, 0.2)", borderRadius: "8px", padding: "0.75rem", marginBottom: "1rem", color: "var(--color-success)", fontSize: "0.875rem" }}>
            Profile updated successfully!
          </div>
        )}

        {error && (
          <div style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "8px", padding: "0.75rem", marginBottom: "1rem", color: "var(--color-danger)", fontSize: "0.875rem" }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="card" style={{ marginBottom: "1rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem", color: "var(--color-text-secondary)" }}>
              Basic Information
            </h2>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label className="label">
                  <User size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Full Name
                </label>
                <input
                  className="input-field"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="label">
                  <User size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Family Name
                </label>
                <input
                  className="input-field"
                  value={form.family_name}
                  onChange={(e) => setForm({ ...form, family_name: e.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "1rem" }}>
              <div>
                <label className="label">
                  <Mail size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Email
                </label>
                <input className="input-field" value={user?.email || ""} disabled style={{ opacity: 0.5 }} />
              </div>

              <div>
                <label className="label">
                  <Phone size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Phone
                </label>
                <input
                  className="input-field"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+1234567890"
                />
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: "1rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem", color: "var(--color-text-secondary)" }}>
              Personal Details
            </h2>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label className="label">
                  <Briefcase size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Occupation
                </label>
                <input
                  className="input-field"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                  placeholder="e.g. Software Engineer"
                />
              </div>

              <div>
                <label className="label">
                  <Cake size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Date of Birth
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                  max={new Date().toISOString().split("T")[0]}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "1rem" }}>
              <div>
                <label className="label">
                  <Heart size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Marital Status
                </label>
                <select
                  className="input-field"
                  value={form.marital_status}
                  onChange={(e) => setForm({ ...form, marital_status: e.target.value as "single" | "married" | "" })}
                >
                  <option value="">Select...</option>
                  <option value="single">Single</option>
                  <option value="married">Married</option>
                </select>
              </div>

              {form.marital_status === "married" && (
                <div>
                  <label className="label">
                    <Calendar size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                    Marriage Date
                  </label>
                  <input
                    type="date"
                    className="input-field"
                    value={form.anniversary_date}
                    onChange={(e) => setForm({ ...form, anniversary_date: e.target.value })}
                    max={new Date().toISOString().split("T")[0]}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ marginBottom: "1rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem", color: "var(--color-text-secondary)" }}>
              Location & Additional Info
            </h2>

            <div style={{ marginBottom: "1rem" }}>
              <label className="label">
                <MapPin size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                Address
              </label>
              <input
                className="input-field"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="123 Main St, City, Country"
              />
            </div>

            <div>
              <label className="label">
                <FileText size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                Notes
              </label>
              <textarea
                className="input-field"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Any additional notes about yourself..."
                rows={3}
                style={{ resize: "vertical", minHeight: "80px" }}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={isPending} style={{ width: "100%", justifyContent: "center", padding: "0.75rem" }}>
            {isPending ? <Loader2 size={16} className="animate-spin" /> : <><Save size={16} /> Save Changes</>}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}
