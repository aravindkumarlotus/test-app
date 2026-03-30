"use client";

import React from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { Heart, Download, FileText, Loader2 } from "lucide-react";
import type { MyDonation } from "@/types";

interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
}

export default function MyDonationsPage() {
  const { currentChurch } = useAuth();

  const { data: donations, isLoading } = useQuery<PaginatedResponse<MyDonation>>({
    queryKey: ["my-donations", currentChurch?.id],
    queryFn: () => api.get("/api/donations/my-donations", { params: { church_id: currentChurch?.id } }).then((r) => r.data),
    enabled: !!currentChurch?.id,
  });

  const downloadReceipt = (receiptNumber: string) => {
    window.open(`/api/donations/receipts/${receiptNumber}.pdf`, "_blank");
  };

  const totalAmount = donations?.items?.reduce((sum, d) => sum + d.amount, 0) ?? 0;

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ marginBottom: "1.5rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>My Donations</h1>
          <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
            View your donation history and download receipts
          </p>
        </div>

        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "3rem" }}>
            <Loader2 size={32} className="animate-spin" style={{ color: "var(--color-secondary)" }} />
          </div>
        ) : !donations?.items?.length ? (
          <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
            <Heart size={48} style={{ margin: "0 auto 1rem", opacity: 0.3 }} />
            <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem" }}>No Donations Yet</h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
              Your donation history will appear here once you make a donation.
            </p>
          </div>
        ) : (
          <>
            <div style={{ 
              background: "linear-gradient(135deg, rgba(82, 196, 177, 0.15), rgba(21, 96, 100, 0.1))",
              border: "1px solid rgba(82, 196, 177, 0.2)",
              borderRadius: "12px",
              padding: "1.5rem",
              marginBottom: "1.5rem"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <div style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, var(--color-accent), #3DA898)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <Heart size={24} color="white" />
                </div>
                <div>
                  <p style={{ fontSize: "0.75rem", color: "var(--color-secondary)", fontWeight: 600, textTransform: "uppercase", margin: 0 }}>
                    Total Contributions
                  </p>
                  <p style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--color-text)", margin: 0 }}>
                    ₹{totalAmount.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {donations.items.map((donation) => (
                <div key={donation.id} className="card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
                        <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>{donation.category_name}</h3>
                        <span className={`badge ${donation.payment_status === "completed" ? "badge-success" : "badge-warning"}`}>
                          {donation.payment_status}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "1rem", fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                        <span>{donation.created_at ? new Date(donation.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""}</span>
                        <span style={{ textTransform: "capitalize" }}>{donation.payment_method}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--color-accent)", marginBottom: "0.5rem" }}>
                        ₹{donation.amount.toLocaleString()}
                      </div>
                      {donation.has_receipt && donation.receipt_number && (
                        <button 
                          className="btn-secondary" 
                          style={{ padding: "0.375rem 0.75rem", fontSize: "0.75rem" }}
                          onClick={() => downloadReceipt(donation.receipt_number!)}
                        >
                          <Download size={12} /> Receipt
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
