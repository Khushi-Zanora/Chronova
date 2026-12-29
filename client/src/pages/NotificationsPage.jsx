import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Clock,
  Flame,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/common/EmptyState';
import { notificationService } from '@/services/notificationService';
import { getErrorMessage } from '@/lib/utils';

const TYPE_ICON = {
  overdue: { icon: AlertTriangle, cls: 'bg-destructive/15 text-destructive' },
  deadline: { icon: Clock, cls: 'bg-warning/15 text-warning' },
  habit: { icon: Flame, cls: 'bg-success/15 text-success' },
  system: { icon: Bell, cls: 'bg-primary/12 text-primary' },
};

export function NotificationsPage() {
  const [data, setData] = useState({ notifications: [], unreadCount: 0 });
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [browserPerm, setBrowserPerm] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationService.list(unreadOnly);
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load notifications'));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleScan = async () => {
    setScanning(true);
    try {
      const res = await notificationService.scan();
      setData({ notifications: res.notifications, unreadCount: res.unreadCount });
      if (res.scan.createdCount > 0) {
        toast.success(`${res.scan.createdCount} new reminder alert(s)`);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification('CHRONOVA Reminders', {
            body: `You have ${res.scan.createdCount} new alert(s) waiting.`,
          });
        }
      } else {
        toast.info('No new deadline or habit alerts right now');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setScanning(false);
    }
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof Notification === 'undefined') {
      toast.error('Browser notifications are not supported in this browser');
      return;
    }
    const perm = await Notification.requestPermission();
    setBrowserPerm(perm);
    if (perm === 'granted') {
      toast.success('Browser notifications enabled');
    } else {
      toast.info('Browser notification permission was not granted');
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markRead(id);
      await loadNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      toast.success('All notifications marked as read');
      await loadNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await notificationService.remove(id);
      await loadNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setUnreadOnly(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                !unreadOnly ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setUnreadOnly(true)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                unreadOnly ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
              }`}
            >
              Unread ({data.unreadCount})
            </button>
          </div>
          {browserPerm === 'default' && (
            <Button variant="outline" size="sm" onClick={handleEnableBrowserAlerts}>
              <BellRing className="h-3.5 w-3.5" />
              Enable Browser Alerts
            </Button>
          )}
          {browserPerm === 'granted' && <Badge variant="success">Browser Alerts Active</Badge>}
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleScan} disabled={scanning}>
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
            Check Reminders
          </Button>
          {data.unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Loading notifications...</div>
      ) : data.notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'No unread notifications' : 'All caught up'}
          description="Overdue alerts, approaching deadlines, and daily habit reminders are generated automatically by the backend scheduler."
          action={
            <Button variant="outline" size="sm" onClick={handleScan} disabled={scanning}>
              <RefreshCw className="h-3.5 w-3.5" />
              Check Now
            </Button>
          }
          className="py-16"
        />
      ) : (
        <div className="space-y-2.5">
          {data.notifications.map((n) => {
            const meta = TYPE_ICON[n.type] || TYPE_ICON.system;
            const Icon = meta.icon;
            const unread = !n.readAt;
            return (
              <Card
                key={n.id}
                className={unread ? 'border-primary/40 bg-primary/5' : 'opacity-80'}
              >
                <CardContent className="flex items-start justify-between gap-3 p-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${meta.cls}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">{n.title}</p>
                        {unread && <Badge variant="default">New</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{n.message}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {format(new Date(n.createdAt), 'MMM d, yyyy · h:mm a')}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {unread && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        title="Mark as read"
                        onClick={() => handleMarkRead(n.id)}
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-destructive"
                      title="Delete"
                      onClick={() => handleDelete(n.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
