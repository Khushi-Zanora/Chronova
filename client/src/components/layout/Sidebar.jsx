import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flame, X } from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { ChronovaLogo } from '@/components/common/ChronovaLogo';
import { NAV_GROUPS } from './navConfig';
import { useAuthStore } from '@/stores/authStore';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';

function NavContent({ collapsed, onNavigate }) {
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {!collapsed && (
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              {group.label}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-all',
                      collapsed && 'justify-center px-2',
                      isActive
                        ? 'bg-primary/12 text-primary dark:bg-primary/15'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )
                  }
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {!collapsed && (
                    <span className="flex flex-1 items-center justify-between truncate">
                      <span>{item.label}</span>
                      {item.phase && (
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          P{item.phase}
                        </span>
                      )}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const user = useAuthStore((s) => s.user);
  const level = user?.levelInfo?.level || 1;
  const levelTitle = user?.levelInfo?.title || 'Beginner';
  const streak = user?.gamification?.currentStreak || 0;

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex fixed inset-y-0 left-0 z-30 flex-col border-r border-[hsl(var(--sidebar-border))] bg-[hsl(var(--sidebar-background))] transition-all duration-200',
          collapsed ? 'w-[72px]' : 'w-[256px]'
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-[hsl(var(--sidebar-border))] px-4',
            collapsed ? 'justify-center px-2' : 'justify-between'
          )}
        >
          <ChronovaLogo collapsed={collapsed} />
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-[hsl(var(--sidebar-border))] py-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        <NavContent collapsed={collapsed} />

        {/* Bottom User Card */}
        <div className="border-t border-[hsl(var(--sidebar-border))] p-3">
          <div
            className={cn(
              'flex items-center gap-2.5 rounded-lg bg-muted/50 p-2',
              collapsed && 'justify-center p-1.5'
            )}
          >
            <Avatar className="h-8 w-8">
              <AvatarFallback>{getInitials(user?.name)}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">{user?.name}</p>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="truncate">Lvl {level} · {levelTitle}</span>
                  {streak > 0 && (
                    <span className="inline-flex items-center gap-0.5 font-medium text-warning">
                      <Flame className="h-3 w-3" />
                      {streak}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 flex w-[272px] flex-col border-r border-[hsl(var(--sidebar-border))] bg-[hsl(var(--sidebar-background))] shadow-xl animate-fade-in">
            <div className="flex h-16 items-center justify-between border-b border-[hsl(var(--sidebar-border))] px-4">
              <ChronovaLogo />
              <Button variant="ghost" size="icon" onClick={onCloseMobile} aria-label="Close navigation">
                <X className="h-5 w-5" />
              </Button>
            </div>
            <NavContent collapsed={false} onNavigate={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  );
}
