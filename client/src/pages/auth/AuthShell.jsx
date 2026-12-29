import { CheckCircle2, Clock, ShieldCheck, Sparkles } from 'lucide-react';
import { ChronovaLogo } from '@/components/common/ChronovaLogo';

const HIGHLIGHTS = [
  { icon: Clock, text: 'Timestamp-accurate focus tracking that survives refreshes' },
  { icon: CheckCircle2, text: 'Fair productivity scoring weighted by your real commitments' },
  { icon: Sparkles, text: 'Context-aware AI scheduling with explicit approval control' },
  { icon: ShieldCheck, text: 'Private multi-user workspaces with secure session rotation' },
];

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      {/* Brand Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-gradient-to-br from-[#0F172A] via-[#131B2E] to-[#1E1638] p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-violet-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl" />

        <div className="relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 text-white shadow-lg">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="8.5" />
                <path d="M12 7.5V12l3 2" />
              </svg>
            </div>
            <div>
              <p className="text-lg font-bold tracking-[0.14em]">CHRONOVA</p>
              <p className="text-[11px] text-slate-300">Make Every Hour Count.</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Your personal command center for deep work, goals, and consistency.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Unify tasks, live deadline countdowns, recurring habits, focus timers, analytics, and meaningful personal rewards in one calm workspace.
          </p>
          <ul className="space-y-3 pt-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.text} className="flex items-center gap-3 text-sm text-slate-200">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-violet-300">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.text}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          © {new Date().getFullYear()} CHRONOVA. Built for focused execution.
        </p>
      </div>

      {/* Form Panel */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6 animate-fade-in">
          <div className="lg:hidden">
            <ChronovaLogo />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>

          <div className="rounded-xl border bg-card p-6 shadow-card dark:shadow-card-dark">
            {children}
          </div>

          {footer && <div className="text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
