"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import AppLayout from "@/components/app-layout";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Search, BookOpen, ChevronLeft } from "lucide-react";
import type { BibleSearchResponse } from "@/types";

function BibleSearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQuery = searchParams.get("q") || "";
  
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching } = useQuery<BibleSearchResponse>({
    queryKey: ["bible-search", searchTerm, page],
    queryFn: () => {
      const params = new URLSearchParams();
      params.set("q", searchTerm);
      params.set("page", page.toString());
      params.set("per_page", "20");
      return api.get(`/api/bible/search?${params.toString()}`).then((r) => r.data);
    },
    enabled: searchTerm.length >= 2,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.length >= 2) {
      router.push(`/bible/search?q=${encodeURIComponent(searchTerm)}`);
      setPage(1);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setSearchTerm(initialQuery);
    }
  }, [initialQuery]);

  const highlightText = (text: string, query: string) => {
    if (!query) return text;
    
    const parts = text.split(new RegExp(`(${query})`, "gi"));
    return parts.map((part, i) => 
      part.toLowerCase() === query.toLowerCase() 
        ? <mark key={i} style={{ background: "rgba(255, 193, 7, 0.3)", padding: "0 2px", borderRadius: "2px" }}>{part}</mark>
        : part
    );
  };

  return (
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
            marginBottom: "0.5rem"
          }}
        >
          <ChevronLeft size={16} />
          ബൈബിൾ
        </Link>
        
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1rem" }}>
          🔍 വേദവാക്യം തിരയൽ
        </h1>

        <form onSubmit={handleSearch} style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem" }}>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Malayalam words to search..."
            className="input-field"
            style={{ flex: 1 }}
            minLength={2}
          />
          <button type="submit" className="btn-primary" disabled={searchTerm.length < 2}>
            <Search size={16} style={{ marginRight: "0.5rem" }} />
            തിരയുക
          </button>
        </form>

        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
          Type at least 2 characters to search. Search results highlight matching text.
        </p>
      </div>

      {isLoading || isFetching ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton" style={{ height: "80px", borderRadius: "8px" }} />
          ))}
        </div>
      ) : data ? (
        <>
          <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)" }}>
              {data.total} results found for "{data.query}"
            </p>
          </div>

          {data.items.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {data.items.map((result) => (
                <Link
                  key={result.id}
                  href={`/bible/${result.book_name.toLowerCase().replace(/ /g, "-").replace(/1-/g, "1-").replace(/2-/g, "2-")}/${result.chapter}`}
                  style={{ textDecoration: "none" }}
                >
                  <div className="card" style={{ cursor: "pointer", transition: "transform 0.15s ease" }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem" }}>
                      <BookOpen size={18} style={{ color: "var(--color-primary)", marginTop: "2px", flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                          <span style={{ fontWeight: 600, color: "var(--color-text)" }}>
                            {result.book_name} {result.chapter}:{result.verse}
                          </span>
                        </div>
                        <p className="malayalam-text" style={{ lineHeight: 1.7, margin: 0, color: "var(--color-text-secondary)" }}>
                          {highlightText(result.content, data.query)}
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Search size={40} />
              <p>No results found</p>
              <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                Try different keywords or check your spelling
              </p>
            </div>
          )}

          {data.total > data.per_page && (
            <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginTop: "1.5rem" }}>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="btn-secondary"
              >
                Previous
              </button>
              <span style={{ display: "flex", alignItems: "center", padding: "0 1rem" }}>
                Page {page} of {Math.ceil(data.total / data.per_page)}
              </span>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= Math.ceil(data.total / data.per_page)}
                className="btn-secondary"
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : searchTerm.length > 0 && searchTerm.length < 2 ? (
        <div className="empty-state">
          <Search size={40} />
          <p>Type at least 2 characters to search</p>
        </div>
      ) : (
        <div className="empty-state">
          <Search size={40} />
          <p>Enter a search term</p>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
            Search Malayalam Bible verses by keywords
          </p>
        </div>
      )}
    </div>
  );
}

function SearchLoadingFallback() {
  return (
    <div className="animate-fade-in">
      <div style={{ marginBottom: "1.5rem" }}>
        <div className="skeleton" style={{ height: "40px", width: "200px", marginBottom: "1rem" }} />
        <div className="skeleton" style={{ height: "48px", width: "100%", marginBottom: "0.5rem" }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="skeleton" style={{ height: "80px", borderRadius: "8px" }} />
        ))}
      </div>
    </div>
  );
}

export default function BibleSearchPage() {
  return (
    <AppLayout>
      <Suspense fallback={<SearchLoadingFallback />}>
        <BibleSearchContent />
      </Suspense>
    </AppLayout>
  );
}
