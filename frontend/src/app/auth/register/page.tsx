"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { Mail, Lock, User, Phone, Loader2, ArrowRight } from "lucide-react";

export default function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) { setError("Password must be at least 8 characters"); return; }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) { setError("Password must contain letters and numbers"); return; }
    setLoading(true);
    try {
      await register(name, email, password, phone || undefined);
    } catch (err: any) {
      if (!err.response) {
        setError("Network Error: Could not reach the server.");
      } else {
        const detail = err.response?.data?.detail;
        if (Array.isArray(detail)) {
          setError(detail[0].msg);
        } else if (typeof detail === "string") {
          setError(detail);
        } else {
          setError("Registration failed. Please try again.");
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
      <div style={{ width: "100%", maxWidth: "420px" }} className="animate-fade-in">
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <div
            style={{
              width: "56px", height: "56px", borderRadius: "16px",
              background: "linear-gradient(135deg, var(--color-primary), var(--color-accent))",
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              fontWeight: 800, fontSize: "1.5rem", color: "white", marginBottom: "1rem",
            }}
          >
            H
          </div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.5rem" }}>Create account</h1>
          <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>Join the Hibacu community</p>
        </div>

        <form onSubmit={handleSubmit} className="card" style={{ padding: "2rem" }}>
          {error && (
            <div style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", borderRadius: "8px", padding: "0.75rem", marginBottom: "1rem", color: "var(--color-danger)", fontSize: "0.875rem" }}>
              {error}
            </div>
          )}

          <div style={{ marginBottom: "1rem" }}>
            <label className="label">Full Name</label>
            <div style={{ position: "relative" }}>
              <User size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-secondary)" }} />
              <input type="text" className="input-field" style={{ paddingLeft: "40px" }} placeholder="John Doe" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          </div>

          <div style={{ marginBottom: "1rem" }}>
            <label className="label">Email</label>
            <div style={{ position: "relative" }}>
              <Mail size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-secondary)" }} />
              <input type="email" className="input-field" style={{ paddingLeft: "40px" }} placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
          </div>

          <div style={{ marginBottom: "1rem" }}>
            <label className="label">Password</label>
            <div style={{ position: "relative" }}>
              <Lock size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-secondary)" }} />
              <input type="password" className="input-field" style={{ paddingLeft: "40px" }} placeholder="Min 8 chars, letters + numbers" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
          </div>

          <div style={{ marginBottom: "1.5rem" }}>
            <label className="label">Phone (optional)</label>
            <div style={{ position: "relative" }}>
              <Phone size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-secondary)" }} />
              <input type="tel" className="input-field" style={{ paddingLeft: "40px" }} placeholder="+1234567890" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ width: "100%", justifyContent: "center", padding: "0.75rem" }} disabled={loading}>
            {loading ? <Loader2 size={18} className="animate-spin" /> : <><span>Create Account</span><ArrowRight size={16} /></>}
          </button>
        </form>

        <p style={{ textAlign: "center", marginTop: "1.5rem", color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
          Already have an account?{" "}
          <Link href="/auth/login" style={{ color: "var(--color-primary-light)", textDecoration: "none", fontWeight: 500 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
