"use client";

import React, { useState, useEffect } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Save, Loader2, User, Briefcase, Cake, Heart, Calendar, AlertCircle, CheckCircle } from "lucide-react";
import type { MemberProfile } from "@/types";

export default function ProfileCompletionPage() {
  const { user, refreshUser, currentChurch } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  
  const [form, setForm] = useState({
    name: user?.name || "",
    family_name: user?.family_name || "",
    occupation: "",
    date_of_birth: "",
    marital_status: "" as "" | "single" | "married",
    anniversary_date: "",
  });

  const churchId = currentChurch?.id;

  const { data: profile, isLoading: profileLoading } = useQuery<MemberProfile>({
    queryKey: ["profile-completion", churchId],
    queryFn: async () => {
      const { data } = await api.get(`/api/members/${churchId}/profile`);
      return data;
    },
    enabled: !!churchId,
  });

  useEffect(() => {
    if (profile) {
      setForm((prev) => ({
        ...prev,
        occupation: profile?.occupation || "",
        date_of_birth: profile?.date_of_birth || "",
        marital_status: (profile?.marital_status as "" | "single" | "married") || "",
        anniversary_date: profile?.anniversary_date || "",
      }));
    }
  }, [profile]);

  const updateUserMutation = useMutation({
    mutationFn: () => api.put("/api/users/me", { 
      name: form.name, 
      family_name: form.family_name || null 
    }),
    onError: () => setError("Failed to update name"),
  });

  const updateProfileMutation = useMutation({
    mutationFn: () => {
      if (!churchId) return Promise.reject(new Error("No church selected"));
      const payload: Record<string, string | null> = {
        occupation: form.occupation || null,
        marital_status: form.marital_status || null,
      };
      if (form.date_of_birth) {
        payload.date_of_birth = form.date_of_birth;
      }
      if (form.marital_status === "married" && form.anniversary_date) {
        payload.anniversary_date = form.anniversary_date;
      }
      return api.put(`/api/members/${churchId}/profile`, payload);
    },
    onSuccess: () => setSuccess(true),
    onError: () => setError("Failed to update profile"),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (!form.name?.trim()) {
      setError("Name is required");
      return;
    }
    if (!form.occupation?.trim()) {
      setError("Occupation is required");
      return;
    }
    if (!form.date_of_birth) {
      setError("Date of Birth is required");
      return;
    }
    if (!form.marital_status) {
      setError("Marital Status is required");
      return;
    }
    if (form.marital_status === "married" && !form.anniversary_date) {
      setError("Marriage Date is required for married members");
      return;
    }

    try {
      await updateUserMutation.mutateAsync();
      await updateProfileMutation.mutateAsync();
      await refreshUser();
      setTimeout(() => {
        router.push("/dashboard");
      }, 1500);
    } catch {
      // Error is handled in mutations
    }
  };

  const isPending = updateUserMutation.isPending || updateProfileMutation.isPending;

  const completionSteps = [
    { key: "name", label: "Full Name", complete: !!form.name?.trim() },
    { key: "occupation", label: "Occupation", complete: !!form.occupation?.trim() },
    { key: "date_of_birth", label: "Date of Birth", complete: !!form.date_of_birth },
    { key: "marital_status", label: "Marital Status", complete: !!form.marital_status },
    { key: "anniversary_date", label: "Marriage Date", complete: form.marital_status !== "married" || !!form.anniversary_date },
  ];

  const completedCount = completionSteps.filter((s) => s.complete).length;
  const progressPercent = Math.round((completedCount / completionSteps.length) * 100);

  if (!currentChurch) {
    return (
      <AppLayout>
        <div style={{ maxWidth: "600px", margin: "0 auto", padding: "2rem", textAlign: "center" }}>
          <AlertCircle size={48} style={{ color: "var(--color-warning)", marginBottom: "1rem" }} />
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1rem" }}>
            Complete Your Registration
          </h1>
          <p style={{ color: "var(--color-text-secondary)", marginBottom: "1.5rem" }}>
            You need to join a church first before completing your profile.
          </p>
          <button 
            className="btn-primary"
            onClick={() => router.push("/church")}
          >
            Join a Church
          </button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div style={{ maxWidth: "700px", margin: "0 auto", padding: "2rem 1rem" }}>
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <div style={{ 
            width: "80px", 
            height: "80px", 
            borderRadius: "50%", 
            background: "var(--color-primary)", 
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center",
            margin: "0 auto 1rem"
          }}>
            <User size={40} style={{ color: "white" }} />
          </div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, marginBottom: "0.5rem" }}>
            Complete Your Profile
          </h1>
          <p style={{ color: "var(--color-text-secondary)" }}>
            Welcome to {currentChurch.name}! Please complete your profile to continue.
          </p>
        </div>

        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ marginBottom: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
              <span style={{ fontWeight: 600 }}>Profile Completion</span>
              <span style={{ color: "var(--color-primary)", fontWeight: 600 }}>
                {completedCount}/{completionSteps.length}
              </span>
            </div>
            <div style={{ 
              height: "8px", 
              background: "rgba(255,255,255,0.1)", 
              borderRadius: "4px",
              overflow: "hidden"
            }}>
              <div style={{ 
                height: "100%", 
                width: `${progressPercent}%`,
                background: progressPercent === 100 ? "var(--color-success)" : "var(--color-primary)",
                borderRadius: "4px",
                transition: "width 0.3s ease"
              }} />
            </div>
          </div>
          
          <div style={{ display: "grid", gap: "0.5rem" }}>
            {completionSteps.map((step) => (
              <div key={step.key} style={{ 
                display: "flex", 
                alignItems: "center", 
                gap: "0.5rem",
                fontSize: "0.875rem",
                color: step.complete ? "var(--color-success)" : "var(--color-text-secondary)"
              }}>
                {step.complete ? (
                  <CheckCircle size={16} />
                ) : (
                  <div style={{ 
                    width: "16px", 
                    height: "16px", 
                    borderRadius: "50%", 
                    border: "2px solid var(--color-text-secondary)" 
                  }} />
                )}
                {step.label}
              </div>
            ))}
          </div>
        </div>

        {success && (
          <div style={{ 
            background: "rgba(34, 197, 94, 0.1)", 
            border: "1px solid rgba(34, 197, 94, 0.2)", 
            borderRadius: "8px", 
            padding: "1rem", 
            marginBottom: "1rem", 
            color: "var(--color-success)",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}>
            <CheckCircle size={20} />
            Profile completed successfully! Redirecting to dashboard...
          </div>
        )}

        {error && (
          <div style={{ 
            background: "rgba(239, 68, 68, 0.1)", 
            border: "1px solid rgba(239, 68, 68, 0.2)", 
            borderRadius: "8px", 
            padding: "1rem", 
            marginBottom: "1rem", 
            color: "var(--color-danger)",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}>
            <AlertCircle size={20} />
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
                  Full Name <span style={{ color: "var(--color-danger)" }}>*</span>
                </label>
                <input
                  className="input-field"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter your full name"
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
          </div>

          <div className="card" style={{ marginBottom: "1rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "1rem", color: "var(--color-text-secondary)" }}>
              Personal Details
            </h2>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label className="label">
                  <Briefcase size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Occupation <span style={{ color: "var(--color-danger)" }}>*</span>
                </label>
                <input
                  className="input-field"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                  placeholder="e.g. Software Engineer, Teacher"
                  required
                />
              </div>

              <div>
                <label className="label">
                  <Cake size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Date of Birth <span style={{ color: "var(--color-danger)" }}>*</span>
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                  max={new Date().toISOString().split("T")[0]}
                  required
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "1rem" }}>
              <div>
                <label className="label">
                  <Heart size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
                  Marital Status <span style={{ color: "var(--color-danger)" }}>*</span>
                </label>
                <select
                  className="input-field"
                  value={form.marital_status}
                  onChange={(e) => setForm({ ...form, marital_status: e.target.value as "single" | "married" | "" })}
                  required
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
                    Marriage Date <span style={{ color: "var(--color-danger)" }}>*</span>
                  </label>
                  <input
                    type="date"
                    className="input-field"
                    value={form.anniversary_date}
                    onChange={(e) => setForm({ ...form, anniversary_date: e.target.value })}
                    max={new Date().toISOString().split("T")[0]}
                    required
                  />
                </div>
              )}
            </div>
          </div>

          <button 
            type="submit" 
            className="btn-primary" 
            disabled={isPending} 
            style={{ width: "100%", justifyContent: "center", padding: "0.875rem" }}
          >
            {isPending ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <>
                <Save size={18} />
                Complete Profile & Continue
              </>
            )}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}
