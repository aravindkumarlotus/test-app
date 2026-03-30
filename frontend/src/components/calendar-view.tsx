"use client";

import React, { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, Clock, MapPin, Calendar, User } from "lucide-react";
import type { CalendarEvent } from "@/types";

type ViewType = "month" | "week" | "day";

interface CalendarViewProps {
  events: CalendarEvent[];
  onEventClick?: (event: CalendarEvent) => void;
  currentUserId?: number;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function formatTime(time: string | null | undefined): string {
  if (!time) return "";
  return time;
}

function getTimeColor(event: CalendarEvent, currentUserId?: number): string {
  if (event.event_type === "personal" && event.created_by === currentUserId) {
    return "bg-blue-500";
  }
  return "bg-indigo-500";
}

function getTimeBgLight(event: CalendarEvent, currentUserId?: number): string {
  if (event.event_type === "personal" && event.created_by === currentUserId) {
    return "bg-blue-50 border-blue-200";
  }
  return "bg-indigo-50 border-indigo-200";
}

export default function CalendarView({ events, onEventClick, currentUserId }: CalendarViewProps) {
  const [view, setView] = useState<ViewType>("month");
  const [current, setCurrent] = useState(new Date());

  const today = useMemo(() => new Date(), []);

  const navigate = (direction: number) => {
    const newDate = new Date(current);
    if (view === "month") {
      newDate.setMonth(newDate.getMonth() + direction);
    } else if (view === "week") {
      newDate.setDate(newDate.getDate() + direction * 7);
    } else {
      newDate.setDate(newDate.getDate() + direction);
    }
    setCurrent(newDate);
  };

  const goToToday = () => setCurrent(new Date());

  const getMonthDays = useMemo(() => {
    const year = current.getFullYear();
    const month = current.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startPadding = firstDay.getDay();
    const days: { date: Date; isCurrentMonth: boolean; isToday: boolean }[] = [];

    for (let i = startPadding - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      days.push({ date: d, isCurrentMonth: false, isToday: false });
    }
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const d = new Date(year, month, i);
      const isToday = d.toDateString() === today.toDateString();
      days.push({ date: d, isCurrentMonth: true, isToday });
    }
    const endPadding = 42 - days.length;
    for (let i = 1; i <= endPadding; i++) {
      const d = new Date(year, month + 1, i);
      days.push({ date: d, isCurrentMonth: false, isToday: false });
    }
    return days;
  }, [current, today]);

  const getWeekDays = useMemo(() => {
    const start = new Date(current);
    start.setDate(start.getDate() - start.getDay());
    const days: { date: Date; isToday: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push({ date: d, isToday: d.toDateString() === today.toDateString() });
    }
    return days;
  }, [current, today]);

  const getEventsForDate = (date: Date): CalendarEvent[] => {
    const dateStr = date.toISOString().split("T")[0];
    return events.filter((e) => e.event_date === dateStr);
  };

  const monthLabel = `${MONTHS[current.getMonth()]} ${current.getFullYear()}`;
  const weekStart = new Date(current);
  weekStart.setDate(current.getDate() - current.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const weekLabel = `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div className="calendar-container">
      <div className="calendar-header">
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <h2 style={{ fontSize: "1.125rem", fontWeight: 600 }}>
            {view === "month" ? monthLabel : weekLabel}
          </h2>
          <div style={{ display: "flex", gap: "0.25rem" }}>
            <button className="btn-secondary" style={{ padding: "6px" }} onClick={() => navigate(-1)}>
              <ChevronLeft size={16} />
            </button>
            <button className="btn-secondary" style={{ padding: "6px 12px", fontSize: "0.75rem" }} onClick={goToToday}>
              Today
            </button>
            <button className="btn-secondary" style={{ padding: "6px" }} onClick={() => navigate(1)}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div className="view-tabs">
          {(["month", "week", "day"] as ViewType[]).map((v) => (
            <button
              key={v}
              className={view === v ? "tab-active" : "tab-inactive"}
              onClick={() => setView(v)}
            >
              {v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {view === "month" && (
        <div className="calendar-grid">
          <div className="calendar-weekdays">
            {DAYS.map((d) => (
              <div key={d} className="calendar-weekday">{d}</div>
            ))}
          </div>
          <div className="calendar-days">
            {getMonthDays.map(({ date, isCurrentMonth, isToday }, i) => {
              const dayEvents = getEventsForDate(date);
              return (
                <div
                  key={i}
                  className={`calendar-day ${!isCurrentMonth ? "other-month" : ""} ${isToday ? "today" : ""}`}
                >
                  <div className="day-number">{date.getDate()}</div>
                  <div className="day-events">
                    {dayEvents.slice(0, 3).map((e) => (
                      <div
                        key={e.id}
                        className={`day-event ${e.event_type === "personal" ? "personal" : "global"}`}
                        onClick={() => onEventClick?.(e)}
                        style={{ cursor: "pointer" }}
                      >
                        {e.event_time && <Clock size={10} />}
                        <span className="event-title">{e.title}</span>
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="more-events">+{dayEvents.length - 3} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === "week" && (
        <div className="week-view">
          <div className="week-grid">
            <div className="week-time-column" />
            {getWeekDays.map(({ date, isToday }, i) => (
              <div key={i} className={`week-header ${isToday ? "today" : ""}`}>
                <div className="week-day-name">{DAYS[i]}</div>
                <div className={`week-day-num ${isToday ? "today" : ""}`}>{date.getDate()}</div>
              </div>
            ))}
          </div>
          <div className="week-hours">
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="hour-row">
                <div className="hour-label">
                  {h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`}
                </div>
                <div className="hour-cells">
                  {getWeekDays.map(({ date }, dayIdx) => {
                    const dayEvents = getEventsForDate(date).filter((e) => {
                      if (!e.event_time) return false;
                      const hour = parseInt(e.event_time.split(":")[0]);
                      return hour === h;
                    });
                    return (
                      <div key={dayIdx} className="hour-cell">
                        {dayEvents.map((e) => (
                          <div
                            key={e.id}
                            className={`week-event ${e.event_type === "personal" ? "personal" : "global"}`}
                            onClick={() => onEventClick?.(e)}
                            style={{ cursor: "pointer" }}
                          >
                            <div className="event-time">{e.event_time}</div>
                            <div className="event-title">{e.title}</div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "day" && (
        <div className="day-view">
          <div className="day-header">
            <div className="day-full-date">
              {current.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
            </div>
          </div>
          <div className="day-events-list">
            {getEventsForDate(current).length === 0 ? (
              <div className="empty-state" style={{ padding: "3rem" }}>
                <Calendar size={40} />
                <p>No events scheduled for this day</p>
              </div>
            ) : (
              getEventsForDate(current).map((e) => (
                <div
                  key={e.id}
                  className="day-event-card"
                  onClick={() => onEventClick?.(e)}
                  style={{ cursor: "pointer" }}
                >
                  <div className="event-time-badge">
                    <Clock size={14} />
                    {e.event_time && (
                      <span>
                        {e.event_time}
                        {e.end_time && ` - ${e.end_time}`}
                      </span>
                    )}
                  </div>
                  <h4 className="event-card-title">{e.title}</h4>
                  {e.location && (
                    <div className="event-card-meta">
                      <MapPin size={12} /> {e.location}
                    </div>
                  )}
                  <div className="event-card-meta">
                    <span className={`badge ${e.event_type === "personal" ? "badge-info" : "badge-primary"}`}>
                      {e.event_type}
                    </span>
                    {e.is_registered && <span className="badge badge-success">Registered</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <style jsx global>{`
        .calendar-container {
          background: var(--color-bg);
          border-radius: 12px;
          overflow: hidden;
        }
        .calendar-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1rem 1.5rem;
          border-bottom: 1px solid var(--color-border);
        }
        .view-tabs {
          display: flex;
          background: var(--color-bg-secondary);
          border-radius: 8px;
          padding: 4px;
        }
        .tab-active, .tab-inactive {
          padding: 6px 16px;
          border: none;
          border-radius: 6px;
          font-size: 0.8125rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.15s;
        }
        .tab-active {
          background: var(--color-primary);
          color: white;
        }
        .tab-inactive {
          background: transparent;
          color: var(--color-text-secondary);
        }
        .calendar-weekdays {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          background: var(--color-bg-secondary);
          border-bottom: 1px solid var(--color-border);
        }
        .calendar-weekday {
          padding: 0.75rem;
          text-align: center;
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--color-text-secondary);
          text-transform: uppercase;
        }
        .calendar-days {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
        }
        .calendar-day {
          min-height: 100px;
          border-right: 1px solid var(--color-border);
          border-bottom: 1px solid var(--color-border);
          padding: 0.5rem;
        }
        .calendar-day:nth-child(7n) {
          border-right: none;
        }
        .calendar-day.other-month {
          background: var(--color-bg-secondary);
          opacity: 0.5;
        }
        .calendar-day.today {
          background: rgba(99, 102, 241, 0.05);
        }
        .day-number {
          font-size: 0.8125rem;
          font-weight: 500;
          margin-bottom: 0.25rem;
        }
        .calendar-day.today .day-number {
          background: var(--color-primary);
          color: white;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .day-events {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .day-event {
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 0.6875rem;
          display: flex;
          align-items: center;
          gap: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .day-event.global {
          background: var(--color-primary);
          color: white;
        }
        .day-event.personal {
          background: #3b82f6;
          color: white;
        }
        .event-title {
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .more-events {
          font-size: 0.6875rem;
          color: var(--color-text-secondary);
          padding: 0 4px;
        }
        .week-view {
          overflow-x: auto;
        }
        .week-grid {
          display: grid;
          grid-template-columns: 60px repeat(7, 1fr);
          border-bottom: 1px solid var(--color-border);
        }
        .week-time-column {
          background: var(--color-bg-secondary);
        }
        .week-header {
          padding: 0.75rem;
          text-align: center;
          border-left: 1px solid var(--color-border);
        }
        .week-header.today {
          background: rgba(99, 102, 241, 0.05);
        }
        .week-day-name {
          font-size: 0.6875rem;
          font-weight: 600;
          color: var(--color-text-secondary);
          text-transform: uppercase;
        }
        .week-day-num {
          font-size: 1.25rem;
          font-weight: 600;
          margin-top: 0.25rem;
        }
        .week-day-num.today {
          background: var(--color-primary);
          color: white;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto;
        }
        .week-hours {
          max-height: 500px;
          overflow-y: auto;
        }
        .hour-row {
          display: grid;
          grid-template-columns: 60px repeat(7, 1fr);
          min-height: 48px;
          border-bottom: 1px solid var(--color-border);
        }
        .hour-label {
          padding: 0.5rem;
          font-size: 0.6875rem;
          color: var(--color-text-secondary);
          text-align: right;
          padding-right: 0.75rem;
          background: var(--color-bg-secondary);
        }
        .hour-cells {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          border-left: 1px solid var(--color-border);
        }
        .hour-cell {
          border-left: 1px solid var(--color-border);
          padding: 2px;
          position: relative;
        }
        .week-event {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 0.75rem;
        }
        .week-event.global {
          background: var(--color-primary);
          color: white;
        }
        .week-event.personal {
          background: #3b82f6;
          color: white;
        }
        .event-time {
          font-weight: 600;
        }
        .day-view {
          padding: 1rem;
        }
        .day-header {
          margin-bottom: 1.5rem;
        }
        .day-full-date {
          font-size: 1.25rem;
          font-weight: 600;
        }
        .day-events-list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .day-event-card {
          padding: 1rem;
          border-radius: 8px;
          border: 1px solid var(--color-border);
          transition: all 0.15s;
        }
        .day-event-card:hover {
          border-color: var(--color-primary);
          box-shadow: 0 2px 8px rgba(99, 102, 241, 0.1);
        }
        .event-time-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.375rem;
          font-size: 0.8125rem;
          color: var(--color-primary);
          font-weight: 500;
          margin-bottom: 0.5rem;
        }
        .event-card-title {
          font-size: 1rem;
          font-weight: 600;
          margin-bottom: 0.5rem;
        }
        .event-card-meta {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.8125rem;
          color: var(--color-text-secondary);
          margin-top: 0.25rem;
        }
      `}</style>
    </div>
  );
}
