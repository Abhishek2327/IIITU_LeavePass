import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotification } from '../../context/NotificationContext';
import { realParentApi as parentApi } from '../../services/api/realParentApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDateTime } from '../../utils/helpers';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  DoorOpen,
  CalendarCheck,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';

export const ParentNotifications = () => {
  const navigate = useNavigate();
  const { showToast } = useNotification();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'

  const loadNotifications = useCallback(() => {
    let ignore = false;
    setError(null);
    parentApi.getNotifications()
      .then((data) => {
        if (!ignore) setNotifications(data);
      })
      .catch((err) => {
        if (!ignore) {
          console.error(err);
          setError(err.message || 'Failed to load notifications.');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    const cleanup = loadNotifications();
    window.addEventListener('lam_storage_change', loadNotifications);
    return () => {
      cleanup?.();
      window.removeEventListener('lam_storage_change', loadNotifications);
    };
  }, [loadNotifications]);

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await parentApi.markNotificationAsRead(id);
      await loadNotifications();
      showToast({
        type: 'info',
        title: 'Marked as Read',
        message: 'Notification updated',
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await parentApi.markAllNotificationsAsRead(notifications.map((n) => n.id));
      await loadNotifications();
      showToast({
        type: 'success',
        title: 'All Marked Read',
        message: 'All notifications marked as read',
      });
    } catch (err) {
      console.error(err);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'verification_request':
        return <Bell className="w-5 h-5 text-amber-600" />;
      case 'parent_approved':
        return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
      case 'parent_rejected':
        return <XCircle className="w-5 h-5 text-rose-600" />;
      case 'warden_approval':
        return <ShieldCheck className="w-5 h-5 text-blue-600" />;
      case 'head_warden_decision':
        return <CheckCircle2 className="w-5 h-5 text-purple-600" />;
      case 'student_exit':
        return <DoorOpen className="w-5 h-5 text-indigo-600" />;
      case 'student_return':
        return <CalendarCheck className="w-5 h-5 text-teal-600" />;
      case 'return_warning':
      case 'overdue':
        return <AlertTriangle className="w-5 h-5 text-rose-600" />;
      default:
        return <Bell className="w-5 h-5 text-slate-600" />;
    }
  };

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return !n.read;
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="Notifications & Alerts"
        subtitle="Stay updated in real time on verification requests, warden reviews, and gate security scans"
        badge={
          unreadCount > 0 ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {unreadCount} Unread
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
              All caught up
            </span>
          )
        }
        actions={
          unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              icon={CheckCheck}
              onClick={handleMarkAllRead}
            >
              Mark all as read
            </Button>
          )
        }
      />

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-2xl w-fit">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All Notifications ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            filter === 'unread' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Unread Only ({unreadCount})
        </button>
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between gap-4 text-sm">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={loadNotifications}>
            Retry
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications'}
          description={
            filter === 'unread'
              ? 'You have reviewed all your parent notifications.'
              : 'There are no notifications in your inbox at this time.'
          }
          actionLabel={filter === 'unread' ? 'Show All' : undefined}
          onAction={() => setFilter('all')}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                if (!item.read) handleMarkAsRead(item.id);
                if (item.link) navigate(item.link);
              }}
              className={`p-5 rounded-3xl border transition-all duration-200 cursor-pointer shadow-card hover:shadow-card-hover flex items-start gap-4 ${
                !item.read
                  ? 'bg-blue-50/40 border-blue-200 ring-1 ring-blue-500/20'
                  : 'bg-white border-slate-200/80 hover:bg-slate-50/60'
              }`}
            >
              {/* Notification Icon */}
              <div
                className={`p-3 rounded-2xl shrink-0 border ${
                  !item.read ? 'bg-white shadow-sm border-blue-100' : 'bg-slate-50 border-slate-200'
                }`}
              >
                {getNotificationIcon(item.type)}
              </div>

              {/* Message Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 truncate">{item.title}</h4>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-slate-400">
                      {item.timestamp ? formatDateTime(item.timestamp) : 'Recently'}
                    </span>
                    {!item.read && (
                      <span className="w-2 h-2 rounded-full bg-blue-600" title="Unread" />
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.message}</p>

                <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100/80 text-xs">
                  {item.link ? (
                    <span className="text-blue-600 font-semibold inline-flex items-center gap-1 hover:underline">
                      <span>View details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span />
                  )}

                  {!item.read && (
                    <button
                      type="button"
                      onClick={(e) => handleMarkAsRead(item.id, e)}
                      className="text-xs text-slate-400 hover:text-slate-700 font-medium"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
