"use client";

import React from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { HelpCircle } from "lucide-react";

export default function QuizzesPage() {
  const { currentChurch } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["quizzes", currentChurch?.id],
    queryFn: () => api.get(`/api/extras/${currentChurch?.id}/quizzes`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem" }}>Quizzes</h1>
        {isLoading ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem" }}>{[1, 2].map((i) => <div key={i} className="skeleton" style={{ height: "100px", borderRadius: "12px" }} />)}</div>
        ) : !data?.length ? (
          <div className="empty-state"><HelpCircle size={40} /><p>No quizzes yet</p></div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem" }}>
            {data.map((quiz: any) => (
              <div key={quiz.id} className="card">
                <h3 style={{ fontWeight: 600, marginBottom: "0.5rem" }}>{quiz.title}</h3>
                <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>{quiz.question_count} questions</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
