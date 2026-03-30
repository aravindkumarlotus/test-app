"use client";

import React, { useState } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { 
  Heart, Plus, Download, Trash2, Edit, Filter, 
  Loader2, DollarSign, Users, Calendar, TrendingUp,
  X, FileText
} from "lucide-react";
import type { Donation, DonationCategory, DonationStats, Member } from "@/types";
import { formatDate } from "@/lib/utils";

interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
}

export default function DonationsPage() {
  const { currentChurch } = useAuth();
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [editingDonation, setEditingDonation] = useState<Donation | null>(null);
  const [filterMember, setFilterMember] = useState<number | null>(null);
  const [filterCategory, setFilterCategory] = useState<string | null>(null);

  const [form, setForm] = useState({
    member_id: "",
    category_id: "",
    amount: "",
    payment_method: "cash",
    payment_status: "completed",
    transaction_id: "",
    notes: "",
  });

  const [categoryForm, setCategoryForm] = useState({
    name: "",
    description: "",
  });

  const isAdmin = currentChurch && ["Super Admin", "Church Admin", "Priest"].includes(currentChurch.role || "");

  const { data: stats } = useQuery<DonationStats>({
    queryKey: ["donation-stats", currentChurch?.id],
    queryFn: () => api.get(`/api/donations/stats`, { params: { church_id: currentChurch?.id } }).then((r) => r.data),
    enabled: Boolean(currentChurch?.id && isAdmin),
  });

  const { data: donationsData, isLoading: donationsLoading } = useQuery<PaginatedResponse<Donation>>({
    queryKey: ["donations", currentChurch?.id, filterMember, filterCategory],
    queryFn: () => {
      const params: Record<string, string | number> = { church_id: currentChurch?.id! };
      if (filterMember) params.member_id = filterMember;
      if (filterCategory) params.category_id = filterCategory;
      return api.get("/api/donations", { params }).then((r) => r.data);
    },
    enabled: Boolean(currentChurch?.id && isAdmin),
  });

  const { data: categories } = useQuery<DonationCategory[]>({
    queryKey: ["donation-categories", currentChurch?.id],
    queryFn: () => api.get(`/api/donations/categories`, { params: { church_id: currentChurch?.id } }).then((r) => r.data),
    enabled: Boolean(currentChurch?.id),
  });

  const { data: members } = useQuery<{ items: Member[] }>({
    queryKey: ["church-members", currentChurch?.id],
    queryFn: () => api.get(`/api/churches/${currentChurch?.id}/members`).then((r) => r.data),
    enabled: Boolean(currentChurch?.id && isAdmin),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        member_id: parseInt(form.member_id),
        category_id: form.category_id,  // UUID string, not integer
        amount: parseFloat(form.amount),
      };
      return api.post(`/api/donations?church_id=${currentChurch?.id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["donations"] });
      queryClient.invalidateQueries({ queryKey: ["donation-stats"] });
      setShowCreate(false);
      setForm({ member_id: "", category_id: "", amount: "", payment_method: "cash", payment_status: "completed", transaction_id: "", notes: "" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      const payload = {
        category_id: editingDonation?.category_id,
        amount: editingDonation?.amount,
        payment_method: editingDonation?.payment_method,
        payment_status: editingDonation?.payment_status,
      };
      return api.put(`/api/donations/${editingDonation?.id}?church_id=${currentChurch?.id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["donations"] });
      queryClient.invalidateQueries({ queryKey: ["donation-stats"] });
      setEditingDonation(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/api/donations/${id}`, {
        params: { church_id: currentChurch?.id }
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["donations"] });
      queryClient.invalidateQueries({ queryKey: ["donation-stats"] });
    },
    onError: (error: any) => {
      const msg = error?.response?.data?.detail || error.message || "Failed to delete";
      alert(msg);
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: () => api.post(`/api/donations/categories`, { name: categoryForm.name, description: categoryForm.description, church_id: currentChurch?.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["donation-categories"] });
      setCategoryForm({ name: "", description: "" });
      setShowCategories(false);
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; description?: string } }) =>
      api.put(`/api/donations/categories/${id}?church_id=${currentChurch?.id}`, { name: data.name, description: data.description }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["donation-categories"] });
      setEditingCategory(null);
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/donations/categories/${id}`, { params: { church_id: currentChurch?.id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["donation-categories"] });
    },
  });

  const [editingCategory, setEditingCategory] = useState<DonationCategory | null>(null);
  const [categoryEditForm, setCategoryEditForm] = useState({ name: "", description: "" });

  const downloadReceipt = (receiptNumber: string) => {
    const token = localStorage.getItem("access_token");
    window.open(`/api/donations/receipts/${receiptNumber}.pdf`, "_blank");
  };

  if (!isAdmin) {
    return (
      <AppLayout>
        <div className="empty-state">
          <Heart size={40} />
          <p>You don&apos;t have permission to manage donations.</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Donations</h1>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
              {donationsData?.total ?? 0} donations recorded
            </p>
          </div>
          {isAdmin && (
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button className="btn-secondary" onClick={() => setShowCategories(true)}>
                <FileText size={16} /> Categories
              </button>
              <button className="btn-primary" onClick={() => setShowCreate(true)}>
                <Plus size={16} /> Add Donation
              </button>
            </div>
          )}
        </div>

        {isAdmin && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
            <div className="stat-card">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "rgba(82, 196, 177, 0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <DollarSign size={18} style={{ color: "var(--color-accent)" }} />
                </div>
                <span style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>Total Amount</span>
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>₹{(stats?.total_amount ?? 0).toLocaleString()}</div>
            </div>
            <div className="stat-card">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "rgba(21, 96, 100, 0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Heart size={18} style={{ color: "var(--color-secondary)" }} />
                </div>
                <span style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>Total Donations</span>
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>{stats?.total_donations ?? 0}</div>
            </div>
            <div className="stat-card">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "rgba(10, 37, 64, 0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <TrendingUp size={18} style={{ color: "var(--color-primary)" }} />
                </div>
                <span style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>This Month</span>
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>₹{(stats?.this_month_amount ?? 0).toLocaleString()}</div>
            </div>
          </div>
        )}

        {isAdmin && (
          <div style={{ marginBottom: "1rem", display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            <select 
              className="input-field" 
              style={{ width: "auto", minWidth: "150px" }}
              value={filterMember || ""}
              onChange={(e) => setFilterMember(e.target.value ? parseInt(e.target.value) : null)}
            >
              <option value="">All Members</option>
              {members?.items?.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <select 
              className="input-field" 
              style={{ width: "auto", minWidth: "150px" }}
              value={filterCategory || ""}
              onChange={(e) => setFilterCategory(e.target.value || null)}
            >
              <option value="">All Categories</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="card">
          {donationsLoading ? (
            <div style={{ display: "grid", gap: "1rem" }}>
              {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: "60px", borderRadius: "8px" }} />)}
            </div>
          ) : !donationsData?.items?.length ? (
            <div className="empty-state">
              <Heart size={40} />
              <p>No donations found</p>
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Member</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th>Receipt</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {donationsData.items.map((d) => (
                    <tr key={d.id}>
                      <td>{d.created_at ? formatDate(d.created_at) : "-"}</td>
                      <td>{d.member_name || "Unknown"}</td>
                      <td>{d.category_name || "-"}</td>
                      <td style={{ fontWeight: 600 }}>₹{d.amount.toLocaleString()}</td>
                      <td style={{ textTransform: "capitalize" }}>{d.payment_method}</td>
                      <td>
                        <span className={`badge ${d.payment_status === "completed" ? "badge-success" : d.payment_status === "pending" ? "badge-warning" : "badge-danger"}`}>
                          {d.payment_status}
                        </span>
                      </td>
                      <td>
                        {d.has_receipt && d.receipt_number && (
                          <button className="btn-secondary" style={{ padding: "4px 8px", fontSize: "0.75rem" }} onClick={() => downloadReceipt(d.receipt_number!)}>
                            <Download size={12} /> {d.receipt_number}
                          </button>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                          <button className="btn-secondary" style={{ padding: "4px" }} onClick={() => setEditingDonation(d)}>
                            <Edit size={14} />
                          </button>
                          <button className="btn-secondary" style={{ padding: "4px", color: "var(--color-danger)" }} onClick={() => { if(confirm("Delete this donation?")) deleteMutation.mutate(d.id); }}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {showCreate && (
          <div className="modal-overlay" onClick={() => setShowCreate(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "500px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Add Donation</h2>
                <button className="btn-secondary" style={{ padding: "4px" }} onClick={() => setShowCreate(false)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div>
                    <label className="label">Member *</label>
                    <select className="input-field" value={form.member_id} onChange={(e) => setForm({ ...form, member_id: e.target.value })} required>
                      <option value="">Select member</option>
                      {members?.items?.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Category *</label>
                    <select className="input-field" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} required>
                      <option value="">Select category</option>
                      {categories?.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div>
                      <label className="label">Amount *</label>
                      <input type="number" className="input-field" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0.00" min="0" step="0.01" required />
                    </div>
                    <div>
                      <label className="label">Payment Method</label>
                      <select className="input-field" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
                        <option value="cash">Cash</option>
                        <option value="bank">Bank Transfer</option>
                        <option value="online">Online</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="label">Transaction ID</label>
                    <input type="text" className="input-field" value={form.transaction_id} onChange={(e) => setForm({ ...form, transaction_id: e.target.value })} placeholder="Optional" />
                  </div>
                  <div>
                    <label className="label">Notes</label>
                    <textarea className="input-field" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" />
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", marginTop: "1.5rem" }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
                    {createMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Add Donation"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showCategories && (
          <div className="modal-overlay" onClick={() => setShowCategories(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "500px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Donation Categories</h2>
                <button className="btn-secondary" style={{ padding: "4px" }} onClick={() => setShowCategories(false)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); createCategoryMutation.mutate(); }} style={{ marginBottom: "1.5rem" }}>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <input className="input-field" value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} placeholder="Category name" required />
                  <input className="input-field" value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} placeholder="Description (optional)" style={{ flex: 1 }} />
                  <button type="submit" className="btn-primary" disabled={createCategoryMutation.isPending}>
                    <Plus size={14} />
                  </button>
                </div>
              </form>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {categories?.map((c) => (
                  <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", background: "var(--color-bg-secondary)", borderRadius: "8px" }}>
                    <div>
                      <div style={{ fontWeight: 500 }}>{c.name}</div>
                      {c.description && <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{c.description}</div>}
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button className="btn-secondary" style={{ padding: "4px" }} onClick={() => { setEditingCategory(c); setCategoryEditForm({ name: c.name, description: c.description || "" }); }}>
                        <Edit size={14} />
                      </button>
                      <button className="btn-secondary" style={{ padding: "4px", color: "var(--color-danger)" }} onClick={() => { if(confirm("Delete this category?")) deleteCategoryMutation.mutate(c.id); }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {!categories?.length && <p style={{ textAlign: "center", color: "var(--color-text-secondary)" }}>No categories yet</p>}
              </div>
            </div>
          </div>
        )}

        {editingCategory && (
          <div className="modal-overlay" onClick={() => setEditingCategory(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "400px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Edit Category</h2>
                <button className="btn-secondary" style={{ padding: "4px" }} onClick={() => setEditingCategory(null)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); updateCategoryMutation.mutate({ id: editingCategory.id, data: categoryEditForm }); }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div>
                    <label className="label">Name *</label>
                    <input className="input-field" value={categoryEditForm.name} onChange={(e) => setCategoryEditForm({ ...categoryEditForm, name: e.target.value })} placeholder="Category name" required />
                  </div>
                  <div>
                    <label className="label">Description</label>
                    <input className="input-field" value={categoryEditForm.description} onChange={(e) => setCategoryEditForm({ ...categoryEditForm, description: e.target.value })} placeholder="Description (optional)" />
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", marginTop: "1.5rem" }}>
                  <button type="button" className="btn-secondary" onClick={() => setEditingCategory(null)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={updateCategoryMutation.isPending}>
                    {updateCategoryMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {editingDonation && (
          <div className="modal-overlay" onClick={() => setEditingDonation(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "500px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Edit Donation</h2>
                <button className="btn-secondary" style={{ padding: "4px" }} onClick={() => setEditingDonation(null)}><X size={16} /></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate(); }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div>
                    <label className="label">Amount</label>
                    <input type="number" className="input-field" value={editingDonation.amount} onChange={(e) => setEditingDonation({ ...editingDonation, amount: parseFloat(e.target.value) })} min="0" step="0.01" />
                  </div>
                  <div>
                    <label className="label">Payment Method</label>
                    <select className="input-field" value={editingDonation.payment_method} onChange={(e) => setEditingDonation({ ...editingDonation, payment_method: e.target.value })}>
                      <option value="cash">Cash</option>
                      <option value="bank">Bank Transfer</option>
                      <option value="online">Online</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Status</label>
                    <select className="input-field" value={editingDonation.payment_status} onChange={(e) => setEditingDonation({ ...editingDonation, payment_status: e.target.value })}>
                      <option value="completed">Completed</option>
                      <option value="pending">Pending</option>
                      <option value="failed">Failed</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", marginTop: "1.5rem" }}>
                  <button type="button" className="btn-secondary" onClick={() => setEditingDonation(null)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
