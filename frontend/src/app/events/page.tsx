"use client";

import React, { useState, useMemo } from "react";
import AppLayout from "@/components/app-layout";
import { useAuth } from "@/providers/auth-provider";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import { Calendar, MapPin, Users, Plus, Clock, Loader2, List, LayoutGrid, Trash2, Edit, User } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { Event, CalendarEvent, PaginatedResponse } from "@/types";
import CalendarView from "@/components/calendar-view";

type ViewMode = "calendar" | "list";
type EventFilter = "all" | "global" | "personal";

export default function EventsPage() {
  const { currentChurch, user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<ViewMode>("calendar");
  const [eventFilter, setEventFilter] = useState<EventFilter>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [page, setPage] = useState(1);

  const [form, setForm] = useState({
    title: "",
    description: "",
    event_date: "",
    event_time: "",
    end_time: "",
    location: "",
    capacity: "",
    event_type: "personal",
    is_private: true,
  });

  const canCreateGlobal = currentChurch && ["Super Admin", "Church Admin", "Priest"].includes(currentChurch.role || "");
  const canManageAllEvents = currentChurch && ["Super Admin", "Church Admin", "Priest"].includes(currentChurch.role || "");

  const { data, isLoading } = useQuery<PaginatedResponse<Event>>({
    queryKey: ["events", currentChurch?.id, page, eventFilter],
    queryFn: () => {
      const params: Record<string, string | number> = { page, per_page: 50 };
      if (eventFilter !== "all") params.event_type = eventFilter;
      return api.get(`/api/events/${currentChurch?.id}`, { params }).then((r) => r.data);
    },
    enabled: !!currentChurch?.id,
  });

  const calendarEvents: CalendarEvent[] = useMemo(() => {
    if (!data?.items) return [];
    return data.items.map((e) => ({
      id: e.id,
      title: e.title,
      event_date: e.event_date,
      event_time: e.event_time,
      end_time: e.end_time,
      location: e.location,
      event_type: e.event_type,
      is_private: e.is_private,
      is_registered: e.is_registered,
      created_by: e.created_by,
    }));
  }, [data]);

  const createMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        capacity: form.capacity ? parseInt(form.capacity) : null,
      };
      return api.post(`/api/events/${currentChurch?.id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setShowCreate(false);
      setForm({
        title: "",
        description: "",
        event_date: "",
        event_time: "",
        end_time: "",
        location: "",
        capacity: "",
        event_type: "personal",
        is_private: true,
      });
    },
  });

  const registerMutation = useMutation({
    mutationFn: (eventId: number) => api.post(`/api/events/${currentChurch?.id}/${eventId}/register`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  const unregisterMutation = useMutation({
    mutationFn: (eventId: number) => api.delete(`/api/events/${currentChurch?.id}/${eventId}/register`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (eventId: number) => api.delete(`/api/events/${currentChurch?.id}/${eventId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setSelectedEvent(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ eventId, data }: { eventId: number; data: Partial<typeof form> }) => {
      const payload = {
        ...data,
        capacity: data.capacity ? parseInt(data.capacity as string) : null,
      };
      return api.put(`/api/events/${currentChurch?.id}/${eventId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setSelectedEvent(null);
      setShowEdit(false);
    },
  });

  const [showEdit, setShowEdit] = useState(false);

  const openEdit = (event: Event) => {
    setSelectedEvent(event);
    setForm({
      title: event.title,
      description: event.description || "",
      event_date: event.event_date,
      event_time: event.event_time || "",
      end_time: event.end_time || "",
      location: event.location || "",
      capacity: event.capacity?.toString() || "",
      event_type: event.event_type,
      is_private: event.is_private,
    });
    setShowEdit(true);
  };

  const handleEventClick = (event: CalendarEvent) => {
    const fullEvent = data?.items?.find((e) => e.id === event.id);
    if (fullEvent) setSelectedEvent(fullEvent);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>Events</h1>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
              {data?.total ?? 0} events
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <div className="view-tabs" style={{ background: "var(--color-bg-secondary)" }}>
              <button
                className={viewMode === "calendar" ? "tab-active" : "tab-inactive"}
                onClick={() => setViewMode("calendar")}
                style={{ padding: "8px 12px", border: "none", borderRadius: "6px", fontSize: "0.8125rem", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
              >
                <LayoutGrid size={14} /> Calendar
              </button>
              <button
                className={viewMode === "list" ? "tab-active" : "tab-inactive"}
                onClick={() => setViewMode("list")}
                style={{ padding: "8px 12px", border: "none", borderRadius: "6px", fontSize: "0.8125rem", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
              >
                <List size={14} /> List
              </button>
            </div>
            <button className="btn-primary" onClick={() => setShowCreate(true)}>
              <Plus size={16} /> New Event
            </button>
          </div>
        </div>

        <div style={{ marginBottom: "1rem", display: "flex", gap: "0.5rem" }}>
          {(["all", "global", "personal"] as EventFilter[]).map((filter) => (
            <button
              key={filter}
              className={eventFilter === filter ? "btn-primary" : "btn-secondary"}
              style={{ padding: "6px 12px", fontSize: "0.8125rem" }}
              onClick={() => setEventFilter(filter)}
            >
              {filter === "all" ? "All Events" : filter === "global" ? "Global Events" : "My Events"}
            </button>
          ))}
        </div>

        {viewMode === "calendar" ? (
          <CalendarView
            events={calendarEvents}
            onEventClick={handleEventClick}
            currentUserId={currentUser?.id}
          />
        ) : (
          <div>
            {isLoading ? (
              <div style={{ display: "grid", gap: "1rem" }}>
                {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: "140px", borderRadius: "12px" }} />)}
              </div>
            ) : !data?.items?.length ? (
              <div className="empty-state"><Calendar size={40} /><p>No events found</p></div>
            ) : (
              <div style={{ display: "grid", gap: "1rem" }}>
                {data.items.map((event) => (
                  <div key={event.id} className="card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
                          <h3 style={{ fontSize: "1.125rem", fontWeight: 600 }}>{event.title}</h3>
                          <span className={`badge ${event.event_type === "personal" ? "badge-info" : "badge-primary"}`}>
                            {event.event_type}
                          </span>
                          {event.is_private && <span className="badge badge-secondary">Private</span>}
                        </div>
                        {event.description && (
                          <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem", marginBottom: "0.75rem" }}>
                            {event.description}
                          </p>
                        )}
                        <div style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap", fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                          <span style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                            <Calendar size={14} /> {formatDate(event.event_date)}
                          </span>
                          {event.event_time && (
                            <span style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                              <Clock size={14} /> {event.event_time}
                              {event.end_time && ` - ${event.end_time}`}
                            </span>
                          )}
                          {event.location && (
                            <span style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                              <MapPin size={14} /> {event.location}
                            </span>
                          )}
                          <span style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                            <Users size={14} /> {event.registration_count || 0}
                            {event.capacity ? `/${event.capacity}` : ""} registered
                          </span>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        {(event.created_by === currentUser?.id || (canManageAllEvents && event.event_type === "global")) && (
                          <>
                            <button className="btn-secondary" style={{ padding: "6px" }} onClick={() => openEdit(event)}>
                              <Edit size={14} />
                            </button>
                            <button
                              className="btn-secondary"
                              style={{ padding: "6px", color: "var(--color-error)" }}
                              onClick={() => deleteMutation.mutate(event.id)}
                              disabled={deleteMutation.isPending}
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                        {event.event_type === "global" && (
                          event.is_registered ? (
                            <button className="btn-secondary" onClick={() => unregisterMutation.mutate(event.id)}>
                              Unregister
                            </button>
                          ) : (
                            <button className="btn-primary" onClick={() => registerMutation.mutate(event.id)}>
                              Register
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Create Modal */}
        {showCreate && (
          <div className="modal-overlay" onClick={() => setShowCreate(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "500px" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "1.25rem" }}>Create Event</h2>
              <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div>
                    <label className="label">Event Type</label>
                    <div style={{ display: "flex", gap: "1rem" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}>
                        <input
                          type="radio"
                          name="event_type"
                          value="personal"
                          checked={form.event_type === "personal"}
                          onChange={() => setForm({ ...form, event_type: "personal", is_private: true })}
                        />
                        <span style={{ fontSize: "0.875rem" }}>Personal (only you can see)</span>
                      </label>
                      {canCreateGlobal && (
                        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}>
                          <input
                            type="radio"
                            name="event_type"
                            value="global"
                            checked={form.event_type === "global"}
                            onChange={() => setForm({ ...form, event_type: "global", is_private: false })}
                          />
                          <span style={{ fontSize: "0.875rem" }}>Global (visible to church)</span>
                        </label>
                      )}
                    </div>
                  </div>

                  <div><label className="label">Title *</label><input className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
                  <div><label className="label">Description</label><textarea className="input-field" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div><label className="label">Date *</label><input type="date" className="input-field" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} required /></div>
                    <div><label className="label">Time</label><input type="time" className="input-field" value={form.event_time} onChange={(e) => setForm({ ...form, event_time: e.target.value })} /></div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div><label className="label">End Time</label><input type="time" className="input-field" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></div>
                    <div><label className="label">Location</label><input className="input-field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
                  </div>
                  <div><label className="label">Capacity</label><input type="number" className="input-field" placeholder="Leave empty for unlimited" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
                </div>
                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", marginTop: "1.5rem" }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
                    {createMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Create Event"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Modal */}
        {showEdit && (
          <div className="modal-overlay" onClick={() => setShowEdit(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "500px" }}>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "1.25rem" }}>Edit Event</h2>
              <form onSubmit={(e) => { e.preventDefault(); selectedEvent && updateMutation.mutate({ eventId: selectedEvent.id, data: form }); }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div>
                    <label className="label">Event Type</label>
                    <div style={{ display: "flex", gap: "1rem" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}>
                        <input
                          type="radio"
                          name="event_type"
                          value="personal"
                          checked={form.event_type === "personal"}
                          onChange={() => setForm({ ...form, event_type: "personal", is_private: true })}
                        />
                        <span style={{ fontSize: "0.875rem" }}>Personal</span>
                      </label>
                      {canCreateGlobal && (
                        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}>
                          <input
                            type="radio"
                            name="event_type"
                            value="global"
                            checked={form.event_type === "global"}
                            onChange={() => setForm({ ...form, event_type: "global", is_private: false })}
                          />
                          <span style={{ fontSize: "0.875rem" }}>Global</span>
                        </label>
                      )}
                    </div>
                  </div>

                  <div><label className="label">Title *</label><input className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
                  <div><label className="label">Description</label><textarea className="input-field" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div><label className="label">Date *</label><input type="date" className="input-field" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} required /></div>
                    <div><label className="label">Time</label><input type="time" className="input-field" value={form.event_time} onChange={(e) => setForm({ ...form, event_time: e.target.value })} /></div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                    <div><label className="label">End Time</label><input type="time" className="input-field" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></div>
                    <div><label className="label">Location</label><input className="input-field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
                  </div>
                  <div><label className="label">Capacity</label><input type="number" className="input-field" placeholder="Leave empty for unlimited" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
                </div>
                <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", marginTop: "1.5rem" }}>
                  <button type="button" className="btn-secondary" onClick={() => setShowEdit(false)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Event Details Modal */}
        {selectedEvent && (
          <div className="modal-overlay" onClick={() => setSelectedEvent(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "500px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                    <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>{selectedEvent.title}</h2>
                    <span className={`badge ${selectedEvent.event_type === "personal" ? "badge-info" : "badge-primary"}`}>
                      {selectedEvent.event_type}
                    </span>
                  </div>
                  {selectedEvent.description && (
                    <p style={{ color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>{selectedEvent.description}</p>
                  )}
                </div>
                <button className="btn-secondary" style={{ padding: "6px" }} onClick={() => setSelectedEvent(null)}>✕</button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginBottom: "1.5rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                  <Calendar size={16} /> {formatDate(selectedEvent.event_date)}
                </div>
                {selectedEvent.event_time && (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                    <Clock size={16} /> {selectedEvent.event_time} {selectedEvent.end_time && `- ${selectedEvent.end_time}`}
                  </div>
                )}
                {selectedEvent.location && (
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                    <MapPin size={16} /> {selectedEvent.location}
                  </div>
                )}
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--color-text-secondary)", fontSize: "0.875rem" }}>
                  <Users size={16} /> {selectedEvent.registration_count || 0} registered {selectedEvent.capacity && `/ ${selectedEvent.capacity}`}
                </div>
              </div>

              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                {(selectedEvent.created_by === currentUser?.id || (canManageAllEvents && selectedEvent.event_type === "global")) && (
                  <>
                    <button className="btn-secondary" style={{ display: "flex", alignItems: "center", gap: "0.375rem" }} onClick={() => openEdit(selectedEvent)}>
                      <Edit size={14} /> Edit
                    </button>
                    <button
                      className="btn-secondary"
                      style={{ display: "flex", alignItems: "center", gap: "0.375rem", color: "var(--color-error)" }}
                      onClick={() => { if(confirm("Delete this event?")) deleteMutation.mutate(selectedEvent.id); }}
                      disabled={deleteMutation.isPending}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </>
                )}
                {selectedEvent.event_type === "global" && (
                  selectedEvent.is_registered ? (
                    <button className="btn-secondary" style={{ flex: 1 }} onClick={() => unregisterMutation.mutate(selectedEvent.id)}>
                      Unregister
                    </button>
                  ) : (
                    <button className="btn-primary" style={{ flex: 1 }} onClick={() => registerMutation.mutate(selectedEvent.id)}>
                      Register
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
