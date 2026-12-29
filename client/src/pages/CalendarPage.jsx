import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, ListOrdered } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/common/EmptyState';
import { calendarService } from '@/services/calendarService';
import { cn, formatCountdown, getErrorMessage } from '@/lib/utils';

const KIND_BADGE = {
  task: { label: 'Task', variant: 'default' },
  goal: { label: 'Goal', variant: 'info' },
  milestone: { label: 'Milestone', variant: 'secondary' },
  project: { label: 'Project', variant: 'info' },
  focus: { label: 'Focus', variant: 'success' },
  habit: { label: 'Habit', variant: 'success' },
};

export function CalendarPage() {
  const navigate = useNavigate();
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(new Date());
  const [events, setEvents] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);

  const range = useMemo(() => {
    if (view === 'day') {
      return { start: startOfDay(cursor), end: endOfDay(cursor) };
    }
    if (view === 'week') {
      return { start: startOfWeek(cursor), end: endOfWeek(cursor) };
    }
    return {
      start: startOfWeek(startOfMonth(cursor)),
      end: endOfWeek(endOfMonth(cursor)),
    };
  }, [view, cursor]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await calendarService.getEvents(
        range.start.toISOString(),
        range.end.toISOString()
      );
      setEvents(data.events || []);
      setTimeline(data.timeline || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load calendar'));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const stepPeriod = (dir) => {
    if (view === 'day') setCursor((d) => addDays(d, dir));
    else if (view === 'week') setCursor((d) => addWeeks(d, dir));
    else setCursor((d) => addMonths(d, dir));
  };

  const daysToRender = useMemo(() => {
    const arr = [];
    for (let d = new Date(range.start); d <= range.end; d = addDays(d, 1)) {
      arr.push(new Date(d));
    }
    return arr;
  }, [range]);

  const headerLabel =
    view === 'day'
      ? format(cursor, 'EEEE, MMMM d, yyyy')
      : view === 'week'
        ? `${format(range.start, 'MMM d')} – ${format(range.end, 'MMM d, yyyy')}`
        : format(cursor, 'MMMM yyyy');

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => stepPeriod(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
            Today
          </Button>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => stepPeriod(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="ml-2 text-lg font-semibold tracking-tight">{headerLabel}</h2>
        </div>

        <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
          {['day', 'week', 'month'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setView(mode)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                view === mode
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Calendar Surface */}
        <Card className="xl:col-span-2">
          <CardContent className="p-4">
            {loading ? (
              <div className="py-20 text-center text-sm text-muted-foreground">Loading events...</div>
            ) : view === 'day' ? (
              <div className="space-y-3">
                {events.length === 0 ? (
                  <EmptyState
                    icon={CalendarDays}
                    title="No events scheduled for this day"
                    description="Tasks with deadlines, completed habits, milestones, and focus sessions appear here."
                  />
                ) : (
                  events.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => navigate(ev.route)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors hover:border-primary/40"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: ev.color }} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{ev.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(ev.date), 'h:mm a')}
                            {ev.durationMinutes ? ` · ${ev.durationMinutes} min` : ''}
                          </p>
                        </div>
                      </div>
                      <Badge variant={KIND_BADGE[ev.kind]?.variant || 'secondary'}>
                        {KIND_BADGE[ev.kind]?.label || ev.kind}
                      </Badge>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="grid min-w-[640px] grid-cols-7 gap-1.5">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d} className="pb-1 text-center text-[11px] font-semibold text-muted-foreground">
                      {d}
                    </div>
                  ))}
                  {daysToRender.map((day) => {
                    const dayEvents = events.filter((e) => isSameDay(new Date(e.date), day));
                    const isToday = isSameDay(day, new Date());
                    const inMonth = view === 'week' || isSameMonth(day, cursor);
                    return (
                      <div
                        key={day.toISOString()}
                        className={cn(
                          'flex flex-col rounded-lg border p-1.5 transition-colors',
                          view === 'week' ? 'min-h-[220px]' : 'min-h-[96px]',
                          !inMonth && 'opacity-40 bg-muted/15',
                          isToday && 'border-primary/60 bg-primary/5'
                        )}
                      >
                        <div className="mb-1 flex items-center justify-between">
                          <span
                            className={cn(
                              'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                              isToday ? 'bg-primary text-primary-foreground' : 'text-foreground'
                            )}
                          >
                            {day.getDate()}
                          </span>
                          {dayEvents.length > 0 && (
                            <span className="text-[10px] text-muted-foreground">{dayEvents.length}</span>
                          )}
                        </div>
                        <div className="space-y-1">
                          {dayEvents.slice(0, view === 'week' ? 8 : 3).map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => navigate(ev.route)}
                              className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium text-white transition-opacity hover:opacity-85"
                              style={{ backgroundColor: ev.color }}
                              title={ev.title}
                            >
                              {ev.title}
                            </button>
                          ))}
                          {view === 'month' && dayEvents.length > 3 && (
                            <span className="block px-1 text-[10px] text-muted-foreground">
                              +{dayEvents.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chronological Deadline Timeline */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <ListOrdered className="h-4 w-4 text-primary" />
              <CardTitle>Deadline Timeline</CardTitle>
            </div>
            <CardDescription>Upcoming tasks, goals, projects & milestones</CardDescription>
          </CardHeader>
          <CardContent>
            {timeline.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="Timeline is clear"
                description="Add deadlines to tasks, goals, or milestones to view your chronological roadmap."
              />
            ) : (
              <div className="relative space-y-3 border-l border-border pl-4">
                {timeline.map((item) => {
                  const cd = formatCountdown(item.date);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.route)}
                      className="relative block w-full rounded-lg border p-3 text-left transition-colors hover:border-primary/40"
                    >
                      <span
                        className="absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full border-2 border-background"
                        style={{ backgroundColor: item.overdue ? '#EF4444' : item.color }}
                      />
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium leading-snug text-foreground">{item.title}</p>
                        <Badge variant={cd.overdue ? 'destructive' : cd.urgent ? 'warning' : 'secondary'}>
                          {cd.label}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {format(new Date(item.date), 'MMM d, yyyy · h:mm a')} ·{' '}
                        <span className="capitalize">{item.kind}</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
