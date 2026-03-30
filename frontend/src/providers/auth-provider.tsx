"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import api, { clearAuthCookies } from "@/lib/api";
import type { User, Church } from "@/types";

interface AuthContextType {
  user: User | null;
  currentChurch: Church | null;
  loading: boolean;
  mounted: boolean;
  profileComplete: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => void;
  setCurrentChurch: (church: Church | null) => void;
  refreshUser: () => Promise<void>;
  checkProfileCompletion: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [currentChurch, setCurrentChurch] = useState<Church | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [profileComplete, setProfileComplete] = useState(true);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  const checkProfileCompletion = useCallback(async (): Promise<boolean> => {
    if (!currentChurch?.id) {
      setProfileComplete(false);
      return false;
    }

    try {
      const { data } = await api.get(`/api/members/${currentChurch.id}/profile/completion`);
      const complete = data.is_complete;
      setProfileComplete(complete);
      return complete;
    } catch {
      setProfileComplete(false);
      return false;
    }
  }, [currentChurch?.id]);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get("/api/users/me");
      setUser(data);
      localStorage.setItem("user", JSON.stringify(data));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const savedUser = localStorage.getItem("user");
    const savedChurch = localStorage.getItem("current_church");

    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem("user");
      }
    }

    if (savedChurch) {
      try {
        setCurrentChurch(JSON.parse(savedChurch));
      } catch {
        localStorage.removeItem("current_church");
      }
    }

    setLoading(false);
  }, [mounted]);

  // Profile completion is checked on login and church switch,
  // no need for an additional useEffect that fires on every render

  const login = async (email: string, password: string) => {
    try {
      const { data } = await api.post("/api/auth/login", { email, password }, { withCredentials: true });
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("access_token", data.access_token || "");
      setUser(data.user);

      if (data.user.churches && data.user.churches.length > 0) {
        const firstChurch = {
          id: data.user.churches[0].church_id,
          name: data.user.churches[0].church_name,
          invite_code: "",
          role: data.user.churches[0].role,
        } as Church;
        setCurrentChurch(firstChurch);
        localStorage.setItem("current_church", JSON.stringify(firstChurch));

        const { data: completionData } = await api.get(`/api/members/${firstChurch.id}/profile/completion`);
        const isComplete = completionData.is_complete;
        setProfileComplete(isComplete);

        if (!isComplete) {
          router.push("/complete-profile");
          return;
        }
      } else {
        setProfileComplete(false);
      }

      router.push("/dashboard");

    } catch (er) {
      console.log("error", er);
    } finally { }
  };

  const register = async (name: string, email: string, password: string, phone?: string) => {
    const { data } = await api.post("/api/auth/register", { name, email, password, phone });
    localStorage.setItem("user", JSON.stringify(data.user));
    localStorage.setItem("access_token", data.access_token || "");
    setUser(data.user);
    setProfileComplete(false);
    router.push("/church");
  };

  const logout = async () => {
    try {
      await api.post("/api/auth/logout");
    } catch {
      // Ignore logout errors
    }
    clearAuthCookies();
    localStorage.removeItem("user");
    localStorage.removeItem("current_church");
    localStorage.removeItem("access_token");
    setUser(null);
    setCurrentChurch(null);
    setProfileComplete(true);
    router.push("/auth/login");
  };

  const handleSetChurch = (church: Church | null) => {
    setCurrentChurch(church);
    if (church) {
      localStorage.setItem("current_church", JSON.stringify(church));
    } else {
      localStorage.removeItem("current_church");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        currentChurch,
        loading,
        mounted,
        profileComplete,
        login,
        register,
        logout,
        setCurrentChurch: handleSetChurch,
        refreshUser,
        checkProfileCompletion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
