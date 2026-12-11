import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, FileText, ClipboardList, MessageCircle, Megaphone, X, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import "./NotificationBell.css";

const icons = {
  material: FileText,
  assignment: ClipboardList,
  submission: MessageCircle,
  feedback: MessageCircle,
  announcement: Megaphone
};

const timeAgo = (value) => {
  const date = new Date(value);
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString();
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef(null);
  const navigate = useNavigate();

  const loadNotifications = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const result = await api.getNotifications();
      setItems(result.data || []);
      setUnreadCount(result.unreadCount || 0);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load notifications");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = window.setInterval(() => loadNotifications(), 60000);
    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const markRead = async (item) => {
    if (!item.isRead) {
      try {
        await api.markNotificationRead(item.id);
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, isRead: true } : entry));
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch (err) {
        setError(err.message || "Unable to update notification");
        return;
      }
    }
    setOpen(false);
    if (item.link) navigate(item.link);
  };

  const markAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err.message || "Unable to update notifications");
    }
  };

  const clearAll = async () => {
    if (!items.length || clearing) return;

    const confirmed = window.confirm(
      "Permanently delete all your notifications? This action cannot be undone."
    );
    if (!confirmed) return;

    setClearing(true);
    setError("");
    try {
      await api.clearAllNotifications();
      setItems([]);
      setUnreadCount(0);
    } catch (err) {
      setError(err.message || "Unable to clear notifications");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="notification-root" ref={rootRef}>
      <button className="icon-button notification-trigger" type="button" aria-label={`Notifications, ${unreadCount} unread`} aria-expanded={open} onClick={() => { setOpen((value) => !value); if (!open) loadNotifications(true); }}>
        <Bell size={19} />
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>

      {open && (
        <section className="notification-panel" aria-label="Notifications">
          <header className="notification-panel-header">
            <div><strong>Notifications</strong><span>{unreadCount ? `${unreadCount} unread` : "You're all caught up"}</span></div>
            <div className="notification-panel-actions">
              {unreadCount > 0 && <button type="button" onClick={markAllRead} title="Mark all as read" aria-label="Mark all as read"><CheckCheck size={17} /></button>}
              {items.length > 0 && <button className="notification-clear-button" type="button" onClick={clearAll} disabled={clearing} title="Permanently clear all notifications" aria-label="Clear all notifications"><Trash2 size={16} /><span>{clearing ? "Clearing…" : "Clear all"}</span></button>}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications"><X size={17} /></button>
            </div>
          </header>
          {error && <p className="notification-error">{error}</p>}
          <div className="notification-list">
            {loading ? <div className="notification-empty">Loading notifications…</div> :
              items.length === 0 ? <div className="notification-empty"><Bell size={25} /><strong>No notifications yet</strong><span>Updates about study materials and assignments will appear here.</span></div> :
              items.map((item) => {
                const Icon = icons[item.type] || Bell;
                return <button className={`notification-item ${item.isRead ? "" : "notification-unread"}`} type="button" key={item.id} onClick={() => markRead(item)}>
                  <span className="notification-item-icon"><Icon size={17} /></span>
                  <span className="notification-item-copy"><strong>{item.title}</strong><span>{item.message}</span><time>{timeAgo(item.createdAt)}</time></span>
                  {!item.isRead && <i className="notification-unread-dot" />}
                </button>;
              })
            }
          </div>
          <footer className="notification-panel-footer">Showing your latest 30 notifications</footer>
        </section>
      )}
    </div>
  );
}
