"use client";

import React, { useState, useRef } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { Heart, MessageCircle, ThumbsUp, Send, Loader2, Image, Video, X, Play } from "lucide-react";
import { getInitials, timeAgo } from "@/lib/utils";
import type { FeedComment, PaginatedResponse } from "@/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Attachment {
  id: number;
  file_url: string;
  file_type: "image" | "video" | "other";
  file_name?: string;
}

interface FeedPostWithAttachments {
  id: number;
  church_id: number;
  user_id: number;
  author_name?: string;
  content: string;
  like_count: number;
  comment_count: number;
  is_liked: boolean;
  attachments: Attachment[];
  created_at: string;
}

export default function FeedPage() {
  const { currentChurch, user } = useAuth();
  const queryClient = useQueryClient();
  const [newPost, setNewPost] = useState("");
  const [openComments, setOpenComments] = useState<number | null>(null);
  const [commentText, setCommentText] = useState("");
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  const { data, isLoading } = useQuery<PaginatedResponse<FeedPostWithAttachments>>({
    queryKey: ["feed", currentChurch?.id],
    queryFn: () => api.get(`/api/feed/${currentChurch?.id}`).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  const createPostMutation = useMutation({
    mutationFn: async () => {
      return api.post(`/api/feed/${currentChurch?.id}`, { content: newPost });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      setNewPost("");
    },
    onError: (error: any) => {
      console.error("Feed post error:", error?.response?.data);
    },
  });

  const toggleLike = useMutation({
    mutationFn: (postId: number) => api.post(`/api/feed/${currentChurch?.id}/${postId}/like`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["feed"] }),
  });

  const { data: comments } = useQuery<FeedComment[]>({
    queryKey: ["feed-comments", openComments],
    queryFn: () => api.get(`/api/feed/${currentChurch?.id}/${openComments}/comments`).then((r) => r.data),
    enabled: !!openComments,
  });

  const addComment = useMutation({
    mutationFn: () => api.post(`/api/feed/${currentChurch?.id}/${openComments}/comments`, { content: commentText }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feed-comments"] });
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      setCommentText("");
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter((file) => {
      const isImage = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");
      if (!isImage && !isVideo) return false;
      if (isImage && file.size > 10 * 1024 * 1024) return false;
      if (isVideo && file.size > 100 * 1024 * 1024) return false;
      return true;
    });

    const newPreviews = validFiles.map((file) => URL.createObjectURL(file));
    setAttachments((prev) => [...prev, ...validFiles]);
    setPreviewUrls((prev) => [...prev, ...newPreviews]);
  };

  const removeAttachment = (index: number) => {
    URL.revokeObjectURL(previewUrls[index]);
    setAttachments((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <AppLayout>
      <div className="animate-fade-in" style={{ maxWidth: "640px" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem" }}>Community Feed</h1>

        {/* Create Post */}
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <div className="avatar">{user ? getInitials(user.name) : "?"}</div>
            <div style={{ flex: 1 }}>
              <textarea
                className="input-field"
                placeholder="Share something with your community..."
                value={newPost}
                onChange={(e) => setNewPost(e.target.value)}
                style={{ minHeight: "80px", marginBottom: "0.75rem" }}
              />
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button className="btn-primary" onClick={() => createPostMutation.mutate()} disabled={!newPost.trim() || createPostMutation.isPending}>
                  {createPostMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <><Send size={14} /> Post</>}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Posts */}
        {isLoading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: "120px", borderRadius: "12px" }} />)}
          </div>
        ) : !data?.items?.length ? (
          <div className="empty-state"><Heart size={40} /><p>No posts yet. Be the first to share!</p></div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {data.items.map((post) => (
              <div key={post.id} className="card">
                <div style={{ display: "flex", gap: "0.75rem", marginBottom: "0.75rem" }}>
                  <div className="avatar avatar-sm">{getInitials(post.author_name || "?")}</div>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>{post.author_name}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{timeAgo(post.created_at)}</div>
                  </div>
                </div>
                <p style={{ fontSize: "0.9375rem", lineHeight: 1.6, marginBottom: "0.75rem" }}>{post.content}</p>

                {/* Attachments */}
                {post.attachments && post.attachments.length > 0 && (
                  <div style={{ marginBottom: "0.75rem", borderRadius: "8px", overflow: "hidden", border: "1px solid var(--color-border)" }}>
                    {post.attachments.length === 1 ? (
                      post.attachments[0].file_type === "image" ? (
                        <img
                          src={`${API_URL}${post.attachments[0].file_url}`}
                          alt=""
                          style={{ width: "100%", maxHeight: "400px", objectFit: "cover", cursor: "pointer" }}
                          onClick={() => setLightboxImage(`${API_URL}${post.attachments[0].file_url}`)}
                        />
                      ) : post.attachments[0].file_type === "video" ? (
                        <video
                          src={`${API_URL}${post.attachments[0].file_url}`}
                          controls
                          style={{ width: "100%", maxHeight: "400px" }}
                        />
                      ) : null
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: post.attachments.length === 2 ? "1fr 1fr" : "repeat(3, 1fr)", gap: "2px" }}>
                        {post.attachments.slice(0, 4).map((att, i) => (
                          <div key={att.id} style={{ position: "relative", aspectRatio: "1", overflow: "hidden" }}>
                            {att.file_type === "image" ? (
                              <img
                                src={`${API_URL}${att.file_url}`}
                                alt=""
                                style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "pointer" }}
                                onClick={() => setLightboxImage(`${API_URL}${att.file_url}`)}
                              />
                            ) : att.file_type === "video" ? (
                              <video
                                src={`${API_URL}${att.file_url}`}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : null}
                            {i === 3 && post.attachments.length > 4 && (
                              <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "1.5rem", fontWeight: 600 }}>
                                +{post.attachments.length - 4}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: "flex", gap: "1rem", borderTop: "1px solid var(--color-border)", paddingTop: "0.75rem" }}>
                  <button
                    onClick={() => toggleLike.mutate(post.id)}
                    style={{ display: "flex", alignItems: "center", gap: "0.375rem", background: "none", border: "none", color: post.is_liked ? "var(--color-primary)" : "var(--color-text-secondary)", cursor: "pointer", fontSize: "0.8125rem", padding: "0.25rem 0" }}
                  >
                    <ThumbsUp size={16} fill={post.is_liked ? "currentColor" : "none"} /> {post.like_count}
                  </button>
                  <button
                    onClick={() => setOpenComments(openComments === post.id ? null : post.id)}
                    style={{ display: "flex", alignItems: "center", gap: "0.375rem", background: "none", border: "none", color: "var(--color-text-secondary)", cursor: "pointer", fontSize: "0.8125rem", padding: "0.25rem 0" }}
                  >
                    <MessageCircle size={16} /> {post.comment_count}
                  </button>
                </div>

                {openComments === post.id && (
                  <div style={{ marginTop: "0.75rem", borderTop: "1px solid var(--color-border)", paddingTop: "0.75rem" }}>
                    {comments?.map((c) => (
                      <div key={c.id} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
                        <div className="avatar avatar-sm" style={{ width: "28px", height: "28px", fontSize: "0.625rem" }}>{getInitials(c.author_name || "?")}</div>
                        <div style={{ background: "var(--color-bg)", borderRadius: "8px", padding: "0.5rem 0.75rem", flex: 1 }}>
                          <div style={{ fontSize: "0.75rem", fontWeight: 500, marginBottom: "0.125rem" }}>{c.author_name}</div>
                          <div style={{ fontSize: "0.8125rem" }}>{c.content}</div>
                        </div>
                      </div>
                    ))}
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <input
                        className="input-field"
                        placeholder="Write a comment..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        style={{ flex: 1 }}
                        onKeyDown={(e) => { if (e.key === "Enter" && commentText.trim()) addComment.mutate(); }}
                      />
                      <button className="btn-primary" onClick={() => addComment.mutate()} disabled={!commentText.trim()}>
                        <Send size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox */}
      {lightboxImage && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.9)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}
          onClick={() => setLightboxImage(null)}
        >
          <img src={lightboxImage} alt="" style={{ maxWidth: "90vw", maxHeight: "90vh", objectFit: "contain" }} />
          <button
            style={{ position: "absolute", top: "1rem", right: "1rem", background: "none", border: "none", color: "white", cursor: "pointer", fontSize: "1.5rem" }}
            onClick={() => setLightboxImage(null)}
          >
            <X size={24} />
          </button>
        </div>
      )}
    </AppLayout>
  );
}
