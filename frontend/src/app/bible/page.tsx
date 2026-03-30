"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import AppLayout from "@/components/app-layout";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import {
  BookOpen,
  Search,
  ChevronRight,
  Clock,
  Play,
  Sparkles,
  BookMarked,
  RotateCcw,
  X,
  CheckCircle2
} from "lucide-react";

interface BibleBook {
  id: number;
  book_number: number;
  name: string;
  malayalam_name: string | null;
  testament: string;
  total_chapters: number | null;
}

interface BibleBooksResponse {
  old_testament: BibleBook[];
  new_testament: BibleBook[];
}

interface BibleRandomVerse {
  book_name: string;
  malayalam_name: string | null;
  chapter: number;
  verse: number;
  content: string;
}

interface ReadingProgress {
  id: number;
  book_id: number;
  book_name: string;
  book_name_malayalam: string | null;
  testament: string;
  chapter: number;
  verse: number;
  is_completed: boolean;
  last_read_at: string | null;
  total_chapters: number | null;
  progress_percent: number | null;
}

interface ProgressResponse {
  items: ReadingProgress[];
  total: number;
  completed_books: number;
  total_books: number;
}

export default function BiblePage() {
  const [activeTab, setActiveTab] = useState<"all" | "old" | "new">("all");
  const [showBooks, setShowBooks] = useState(true);

  const { data: booksData, isLoading: booksLoading } = useQuery<BibleBooksResponse>({
    queryKey: ["bible-books"],
    queryFn: () => api.get("/api/bible/books").then((r) => r.data),
  });

  const { data: randomVerse, refetch: refreshRandom } = useQuery<BibleRandomVerse>({
    queryKey: ["bible-random-verse"],
    queryFn: () => api.get("/api/bible/random-verse").then((r) => r.data),
    staleTime: 0,
  });

  const { data: progressData } = useQuery<ProgressResponse>({
    queryKey: ["bible-progress"],
    queryFn: () => api.get("/api/bible/progress").then((r) => r.data),
  });

  const getBookUrl = (book: BibleBook) => {
    const name = book.name.toLowerCase().replace(/\s+/g, "-");
    return `/bible/${name}/1`;
  };

  const formatLastRead = (dateStr: string | null) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days} ദിവസം മുമ്പ്`;
    if (hours > 0) return `${hours} മണിക്കൂർ മുമ്പ്`;
    return "ഇപ്പോൾ";
  };

  const allBooks: BibleBook[] = booksData ? [...(booksData.old_testament || []), ...(booksData.new_testament || [])] : [];
  
  const filteredBooks: BibleBook[] = activeTab === "old" 
    ? (booksData?.old_testament || [])
    : activeTab === "new"
    ? (booksData?.new_testament || [])
    : allBooks;

  const latestProgress = progressData?.items?.[0];

  const latestBook = progressData?.items?.[0];

  return (
    <AppLayout>
      <div className="animate-fade-in" style={{ padding: "1rem" }}>
        <div style={{ marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <BookOpen size={24} color="white" />
            </div>
            <div>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>മലയാള ബൈബിൾ</h1>
              <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", margin: 0 }}>
                Malayalam Bible - 66 Books
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
          <div
            className="card"
            style={{
              background: "linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(139, 92, 246, 0.1))",
              border: "1px solid rgba(99, 102, 241, 0.2)",
              padding: "1.25rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
              <Sparkles size={16} style={{ color: "var(--color-primary)" }} />
              <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-primary)", textTransform: "uppercase" }}>
                ഇന്നത്തെ വാക്യം
              </span>
            </div>
            {randomVerse ? (
              <>
                <p className="malayalam-text" style={{ fontSize: "0.9375rem", lineHeight: 1.7, marginBottom: "0.75rem" }}>
                  "{randomVerse.content.slice(0, 120)}{randomVerse.content.length > 120 ? "..." : ""}"
                </p>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                    {randomVerse.book_name} {randomVerse.chapter}:{randomVerse.verse}
                  </span>
                  <button
                    onClick={() => refreshRandom()}
                    style={{
                      background: "rgba(99, 102, 241, 0.2)",
                      border: "none",
                      borderRadius: "8px",
                      padding: "0.375rem 0.75rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      color: "var(--color-primary)",
                      fontSize: "0.75rem",
                      fontWeight: 500,
                    }}
                  >
                    <RotateCcw size={12} />
                    പുതിയ വാക്യം
                  </button>
                </div>
              </>
            ) : (
              <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>Loading...</p>
            )}
          </div>

          {latestBook ? (
            <Link href={`/bible/${latestBook.book_name.toLowerCase().replace(/\s+/g, "-")}/${latestBook.chapter}`} style={{ textDecoration: "none" }}>
              <div
                className="card"
                style={{
                  background: latestBook.is_completed
                    ? "linear-gradient(135deg, rgba(34, 197, 94, 0.15), rgba(22, 163, 74, 0.1))"
                    : "linear-gradient(135deg, rgba(249, 115, 22, 0.15), rgba(234, 88, 12, 0.1))",
                  border: `1px solid ${latestBook.is_completed ? "rgba(34, 197, 94, 0.3)" : "rgba(249, 115, 22, 0.3)"}`,
                  padding: "1.25rem",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                  <Clock size={16} style={{ color: latestBook.is_completed ? "var(--color-success)" : "#f97316" }} />
                  <span style={{ fontSize: "0.75rem", fontWeight: 600, color: latestBook.is_completed ? "var(--color-success)" : "#f97316", textTransform: "uppercase" }}>
                    {latestBook.is_completed ? "പൂർത്തിയാക്കി" : "വായിക്കുന്നു"}
                  </span>
                </div>
                <h3 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.25rem" }}>{latestBook.book_name}</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)", marginBottom: "0.5rem" }}>
                  അദ്ധ്യായം {latestBook.chapter} {latestBook.total_chapters ? `/ ${latestBook.total_chapters}` : ""} • {formatLastRead(latestBook.last_read_at)}
                </p>
                {!latestBook.is_completed && (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <div style={{ flex: 1, height: "6px", background: "rgba(255, 255, 255, 0.1)", borderRadius: "3px", overflow: "hidden" }}>
                      <div style={{ width: `${latestBook.progress_percent || 0}%`, height: "100%", background: "#f97316", borderRadius: "3px" }} />
                    </div>
                    <span style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{latestBook.progress_percent || 0}%</span>
                  </div>
                )}
                <div style={{ marginTop: "0.75rem", display: "flex", alignItems: "center", gap: "0.5rem", justifyContent: "center", padding: "0.5rem", background: latestBook.is_completed ? "rgba(34, 197, 94, 0.2)" : "rgba(249, 115, 22, 0.2)", borderRadius: "8px", color: latestBook.is_completed ? "var(--color-success)" : "#f97316", fontSize: "0.8125rem", fontWeight: 500 }}>
                  <Play size={14} />
                  {latestBook.is_completed ? "വീണ്ടും വായിക്കുക" : "തുടരുക"}
                </div>
              </div>
            </Link>
          ) : (
            <div className="card" style={{ background: "rgba(249, 115, 22, 0.05)", border: "1px solid rgba(249, 115, 22, 0.2)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "160px", padding: "1.25rem" }}>
              <BookMarked size={32} style={{ color: "var(--color-text-secondary)", marginBottom: "0.75rem", opacity: 0.5 }} />
              <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)", textAlign: "center", marginBottom: "0.5rem" }}>നിങ്ങളുടെ വായന ഇതുവരെ ആരംഭിച്ചിട്ടില്ല</p>
              <button onClick={() => setShowBooks(true)} className="btn-primary" style={{ fontSize: "0.8125rem" }}>വായന ആരംഭിക്കുക</button>
            </div>
          )}

          <Link href="/bible/search" style={{ textDecoration: "none" }}>
            <div className="card" style={{ background: "rgba(16, 185, 129, 0.05)", border: "1px solid rgba(16, 185, 129, 0.2)", padding: "1.25rem", cursor: "pointer" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                <Search size={16} style={{ color: "#10b981" }} />
                <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#10b981", textTransform: "uppercase" }}>തിരയൽ</span>
              </div>
              <h3 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>വേദവാക്യം തിരയുക</h3>
              <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)", marginBottom: "0.75rem" }}>31,000+ വാക്യങ്ങളിൽ നിന്ന് തിരയുക</p>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", padding: "0.5rem", background: "rgba(16, 185, 129, 0.1)", borderRadius: "8px", color: "#10b981", fontSize: "0.8125rem", fontWeight: 500 }}>
                <Search size={14} />
                തിരയാൻ ക്ലിക്ക് ചെയ്യുക
              </div>
            </div>
          </Link>
        </div>

        {progressData && progressData.total > 0 && (
          <div style={{ marginBottom: "1.5rem", padding: "1rem", background: "var(--color-bg-secondary)", borderRadius: "12px", border: "1px solid var(--color-border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
              <h2 style={{ fontSize: "1rem", fontWeight: 600, margin: 0 }}>വായന പുരോഗതി</h2>
              <span style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)" }}>{progressData.completed_books} / {progressData.total_books} പുസ്തകങ്ങൾ</span>
            </div>
            <div style={{ height: "8px", background: "rgba(255, 255, 255, 0.1)", borderRadius: "4px", overflow: "hidden" }}>
              <div style={{ width: `${(progressData.completed_books / progressData.total_books) * 100}%`, height: "100%", background: "linear-gradient(90deg, var(--color-primary), var(--color-accent))", borderRadius: "4px" }} />
            </div>
          </div>
        )}

        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
            <h2 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <BookOpen size={18} />
              വിശുദ്ധ ബൈബിൾ - 66 പുസ്തകങ്ങൾ
            </h2>
            <button
              onClick={() => setShowBooks(!showBooks)}
              style={{
                background: showBooks ? "rgba(99, 102, 241, 0.2)" : "var(--color-bg-secondary)",
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
                padding: "0.375rem 0.75rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.25rem",
                color: "var(--color-text)",
                fontSize: "0.8125rem",
              }}
            >
              {showBooks ? <X size={14} /> : <ChevronRight size={14} />}
              {showBooks ? "അടയ്ക്കുക" : "എല്ലാ പുസ്തകങ്ങളും"}
            </button>
          </div>

          {showBooks && (
            <>
              <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
                {[
                  { key: "all", label: "എല്ലാം" },
                  { key: "old", label: "പഴയ നിയമം" },
                  { key: "new", label: "പുതിയ നിയമം" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as "all" | "old" | "new")}
                    style={{
                      padding: "0.5rem 1rem",
                      borderRadius: "8px",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "0.875rem",
                      fontWeight: 500,
                      background: activeTab === tab.key ? "var(--color-primary)" : "var(--color-bg-secondary)",
                      color: activeTab === tab.key ? "white" : "var(--color-text-secondary)",
                      transition: "all 0.2s",
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {booksLoading ? (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "0.75rem" }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <div key={i} className="skeleton" style={{ height: "90px", borderRadius: "12px" }} />
                  ))}
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "0.75rem" }}>
                  {filteredBooks.map((book) => {
                    const bookProgress = progressData?.items?.find((p) => p.book_id === book.id);
                    return (
                      <Link key={book.id} href={getBookUrl(book)} style={{ textDecoration: "none" }}>
                        <div
                          style={{
                            padding: "1rem",
                            background: "var(--color-bg-secondary)",
                            border: `1px solid ${bookProgress?.is_completed ? "var(--color-success)" : "var(--color-border)"}`,
                            borderRadius: "12px",
                            transition: "all 0.2s",
                            cursor: "pointer",
                            position: "relative",
                            minHeight: "90px",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-2px)")}
                          onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0)")}
                        >
                          {bookProgress?.is_completed && (
                            <div style={{ position: "absolute", top: "8px", right: "8px", width: "20px", height: "20px", borderRadius: "50%", background: "var(--color-success)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                              <CheckCircle2 size={12} color="white" />
                            </div>
                          )}
                          <div>
                            <h4 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.25rem", color: "var(--color-text)", paddingRight: bookProgress?.is_completed ? "24px" : "0" }}>
                              {book.name}
                            </h4>
                            {book.malayalam_name && (
                              <p style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)", margin: 0 }}>{book.malayalam_name}</p>
                            )}
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem" }}>
                            <span style={{ fontSize: "0.6875rem", color: "var(--color-text-secondary)" }}>{book.total_chapters} അദ്ധ്യായങ്ങൾ</span>
                            {bookProgress && !bookProgress.is_completed && (
                              <span style={{ fontSize: "0.6875rem", color: "var(--color-primary)" }}>{bookProgress.progress_percent}%</span>
                            )}
                          </div>
                          {bookProgress && !bookProgress.is_completed && (
                            <div style={{ marginTop: "0.5rem", height: "3px", background: "rgba(255, 255, 255, 0.1)", borderRadius: "2px", overflow: "hidden" }}>
                              <div style={{ width: `${bookProgress.progress_percent || 0}%`, height: "100%", background: "var(--color-primary)", borderRadius: "2px" }} />
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
