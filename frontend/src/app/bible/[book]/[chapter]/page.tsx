"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AppLayout from "@/components/app-layout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { BookOpen, ChevronLeft, ChevronRight, Copy, Check, Share2, X } from "lucide-react";
import type { BibleChapter, BibleBook } from "@/types";

interface BooksData {
  old_testament: BibleBook[];
  new_testament: BibleBook[];
}

export default function BibleChapterPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const bookName = params.book as string;
  const chapterNum = parseInt(params.chapter as string, 10);

  const [copiedVerse, setCopiedVerse] = useState<number | null>(null);
  const [showChapterList, setShowChapterList] = useState(false);

  const { data: booksData } = useQuery<BooksData>({
    queryKey: ["bible-books"],
    queryFn: () => api.get("/api/bible/books").then((r) => r.data),
  });

  const { data, isLoading, error } = useQuery<BibleChapter>({
    queryKey: ["bible-chapter", bookName, chapterNum],
    queryFn: () => api.get(`/api/bible/${bookName}/${chapterNum}`).then((r) => r.data),
    enabled: !!bookName && !!chapterNum,
  });

  const updateProgress = useMutation({
    mutationFn: (data: { book_id: number; chapter: number; verse: number; is_completed: boolean }) =>
      api.put("/api/bible/progress", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bible-progress"] });
    },
  });

  const saveProgress = useCallback(
    (chapter: number, isCompleted: boolean) => {
      if (data?.book_id) {
        updateProgress.mutate({
          book_id: data.book_id,
          chapter,
          verse: 1,
          is_completed: isCompleted,
        });
      }
    },
    [data?.book_id, updateProgress]
  );

  useEffect(() => {
    if (data && data.book_id) {
      const totalVerses = data.total_verses;
      const isCompleted = chapterNum >= (data.total_verses ? 1 : 0);
      saveProgress(chapterNum, isCompleted);
    }
  }, [data, chapterNum, saveProgress]);

  const copyVerse = (verse: number, content: string) => {
    const text = `${data?.book_name || bookName} ${chapterNum}:${verse}\n${content}`;
    navigator.clipboard.writeText(text);
    setCopiedVerse(verse);
    setTimeout(() => setCopiedVerse(null), 2000);
  };

  const shareChapter = () => {
    const text = `${data?.book_name || bookName} ${chapterNum}\n${data?.verses.map((v) => `${v.verse}. ${v.content}`).join("\n") || ""}`;
    if (navigator.share) {
      navigator.share({ text });
    } else {
      navigator.clipboard.writeText(text);
      alert("Chapter copied to clipboard!");
    }
  };

  const navigateChapter = (newChapter: number) => {
    router.push(`/bible/${bookName}/${newChapter}`);
    setShowChapterList(false);
  };

  const getAllBooks = () => {
    if (!booksData) return [];
    return [...(booksData.old_testament || []), ...(booksData.new_testament || [])];
  };

  const getCurrentBook = () => {
    return getAllBooks().find(
      (b) =>
        b.name.toLowerCase().replace(/ /g, "-") === bookName ||
        b.name.toLowerCase().replace(/ /g, "_") === bookName
    );
  };

  const currentBook = getCurrentBook();
  const maxChapters = currentBook?.total_chapters || 50;

  if (isLoading) {
    return (
      <AppLayout>
        <div className="animate-fade-in">
          <div className="skeleton" style={{ height: "40px", width: "200px", marginBottom: "1rem" }} />
          <div className="skeleton" style={{ height: "20px", width: "150px", marginBottom: "1.5rem" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton" style={{ height: "50px", borderRadius: "8px" }} />
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  if (error || !data) {
    return (
      <AppLayout>
        <div className="animate-fade-in">
          <div className="empty-state">
            <BookOpen size={40} />
            <p>Chapter not found</p>
            <Link href="/bible" className="btn-primary" style={{ marginTop: "1rem", textDecoration: "none" }}>
              Back to Bible
            </Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ marginBottom: "1.5rem" }}>
          <Link
            href="/bible"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.25rem",
              color: "var(--color-text-secondary)",
              fontSize: "0.875rem",
              textDecoration: "none",
              marginBottom: "0.5rem",
            }}
          >
            <ChevronLeft size={16} />
            ബൈബിൾ
          </Link>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
            <div>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.25rem" }}>
                {data.book_name} {data.chapter}
              </h1>
              {data.malayalam_name && (
                <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                  {data.malayalam_name}
                </p>
              )}
            </div>

            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={() => setShowChapterList(!showChapterList)}
                className="btn-secondary"
                style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 0.75rem" }}
              >
                <BookOpen size={16} />
                അദ്ധ്യായങ്ങൾ
              </button>
              <button
                onClick={shareChapter}
                className="btn-secondary"
                style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 0.75rem" }}
              >
                <Share2 size={16} />
                പങ്കിടുക
              </button>
            </div>
          </div>

          {/* Chapter Quick Nav */}
          {showChapterList && (
            <div
              style={{
                marginTop: "1rem",
                padding: "1rem",
                background: "var(--color-bg-secondary)",
                borderRadius: "12px",
                border: "1px solid var(--color-border)",
                maxHeight: "300px",
                overflowY: "auto",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>അദ്ധ്യായങ്ങൾ തിരഞ്ഞെടുക്കുക</span>
                <button
                  onClick={() => setShowChapterList(false)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--color-text-secondary)",
                    padding: "0.25rem",
                  }}
                >
                  <X size={16} />
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(50px, 1fr))", gap: "0.5rem" }}>
                {Array.from({ length: maxChapters }, (_, i) => i + 1).map((num) => (
                  <button
                    key={num}
                    onClick={() => navigateChapter(num)}
                    style={{
                      padding: "0.5rem",
                      borderRadius: "8px",
                      border: num === chapterNum ? "2px solid var(--color-primary)" : "1px solid var(--color-border)",
                      background: num === chapterNum ? "rgba(99, 102, 241, 0.2)" : "var(--color-bg)",
                      color: num === chapterNum ? "var(--color-primary)" : "var(--color-text)",
                      fontWeight: num === chapterNum ? 600 : 400,
                      cursor: "pointer",
                      fontSize: "0.875rem",
                      transition: "all 0.15s",
                    }}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className="card"
          style={{
            marginBottom: "1rem",
            padding: 0,
            maxHeight: "calc(100vh - 350px)",
            overflowY: "auto",
          }}
        >
          {data.verses.map((verse) => (
            <div
              key={verse.id}
              id={`verse-${verse.verse}`}
              style={{
                padding: "1rem",
                borderBottom: "1px solid var(--color-border)",
                display: "flex",
                gap: "1rem",
              }}
            >
              <span
                style={{
                  minWidth: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, var(--color-primary), var(--color-accent))",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "white",
                  flexShrink: 0,
                }}
              >
                {verse.verse}
              </span>
              <div style={{ flex: 1 }}>
                <p className="malayalam-text" style={{ lineHeight: 1.9, margin: 0, fontSize: "1.0625rem" }}>
                  {verse.content}
                </p>
              </div>
              <button
                onClick={() => copyVerse(verse.verse, verse.content)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--color-text-secondary)",
                  padding: "0.25rem",
                  opacity: 0.6,
                  transition: "opacity 0.15s",
                }}
                title="Copy verse"
              >
                {copiedVerse === verse.verse ? <Check size={16} style={{ color: "var(--color-success)" }} /> : <Copy size={16} />}
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
          <button
            onClick={() => navigateChapter(chapterNum - 1)}
            disabled={chapterNum <= 1}
            className="btn-secondary"
            style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
          >
            <ChevronLeft size={16} />
            മുമ്പത്തെ
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)" }}>
              അദ്ധ്യായം
            </span>
            <select
              value={chapterNum}
              onChange={(e) => navigateChapter(parseInt(e.target.value, 10))}
              style={{
                padding: "0.5rem 0.75rem",
                borderRadius: "8px",
                border: "1px solid var(--color-border)",
                background: "var(--color-bg)",
                color: "var(--color-text)",
                fontSize: "0.875rem",
                cursor: "pointer",
              }}
            >
              {Array.from({ length: maxChapters }, (_, i) => i + 1).map((num) => (
                <option key={num} value={num}>
                  {num}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => navigateChapter(chapterNum + 1)}
            disabled={chapterNum >= maxChapters}
            className="btn-secondary"
            style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
          >
            അടുത്തത്
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </AppLayout>
  );
}
