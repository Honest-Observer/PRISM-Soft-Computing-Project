import React from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { KTAS } from '../constants';

/* ── Panel ─────────────────────────────────────────────────────────────── */
const PANEL_TONES = {
  accent: { top: 'border-t-[3px] border-t-accent', head: 'to-accent-soft' },
  violet: { top: 'border-t-[3px] border-t-violet', head: 'to-violet-soft' },
  teal: { top: 'border-t-[3px] border-t-teal', head: 'to-teal-soft' },
  warn: { top: 'border-t-[3px] border-t-warn', head: 'to-warn-soft' },
  ok: { top: 'border-t-[3px] border-t-ok', head: 'to-ok-soft' },
};

export function Panel({
  title,
  description,
  action,
  children,
  className = '',
  bodyClassName = 'p-4',
  tone,
}) {
  const t = PANEL_TONES[tone];
  return (
    <section className={`panel ${t ? t.top : ''} ${className}`}>
      {(title || action) && (
        <header className={`flex items-start justify-between gap-3 border-b border-line px-4 py-3 ${t ? `rounded-t-xl bg-gradient-to-r from-white ${t.head}` : ''}`}>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/* ── Button ────────────────────────────────────────────────────────────── */
const BUTTON_VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  quiet: 'btn-quiet',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type="button"
      className={`btn ${BUTTON_VARIANTS[variant]} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
      {...props}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

/* ── Segmented control (tab-like switch) ───────────────────────────────── */
export function Segmented({ options, value, onChange, label }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex max-w-full overflow-x-auto rounded-md border border-line-strong bg-white p-0.5"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`whitespace-nowrap rounded px-3 py-1.5 text-[13px] font-medium transition-colors ${
              active ? 'bg-accent text-white' : 'text-muted hover:bg-canvas hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── Tag / KTAS tag ────────────────────────────────────────────────────── */
const TAG_TONES = {
  neutral: 'border-line bg-canvas text-muted',
  info: 'border-accent/25 bg-accent-soft text-accent',
  violet: 'border-violet/25 bg-violet-soft text-violet',
  teal: 'border-teal/25 bg-teal-soft text-teal',
  ok: 'border-ok/25 bg-ok-soft text-ok',
  warn: 'border-warn/30 bg-warn-soft text-warn',
  crit: 'border-crit/25 bg-crit-soft text-crit',
};

export function Tag({ tone = 'neutral', children, className = '' }) {
  return <span className={`tag ${TAG_TONES[tone]} ${className}`}>{children}</span>;
}

export function KtasTag({ ktas, children }) {
  const meta = KTAS[ktas];
  if (!meta) return null;
  return (
    <span
      className="tag"
      style={{ color: meta.hex, backgroundColor: meta.soft, borderColor: `${meta.hex}40` }}
    >
      {children || meta.label}
    </span>
  );
}

/* ── Stat ──────────────────────────────────────────────────────────────── */
const STAT_TONES = {
  default: 'text-ink',
  ok: 'text-ok',
  warn: 'text-warn',
  crit: 'text-crit',
  accent: 'text-accent',
  violet: 'text-violet',
  teal: 'text-teal',
};

export function Stat({ label, value, tone = 'default', hint, size = 'md' }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted">{label}</div>
      <div
        className={`mt-0.5 font-semibold tabular-nums ${
          size === 'lg' ? 'text-2xl' : 'text-lg'
        } ${STAT_TONES[tone]}`}
      >
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}

/* ── StatTile (tinted metric card) ─────────────────────────────────────── */
const TILE_TONES = {
  neutral: 'border-line bg-canvas text-ink',
  accent: 'border-accent/20 bg-accent-soft text-accent',
  violet: 'border-violet/20 bg-violet-soft text-violet',
  teal: 'border-teal/20 bg-teal-soft text-teal',
  ok: 'border-ok/20 bg-ok-soft text-ok',
  warn: 'border-warn/25 bg-warn-soft text-warn',
  crit: 'border-crit/20 bg-crit-soft text-crit',
};

export function StatTile({ label, value, tone = 'neutral', hint, className = '' }) {
  return (
    <div className={`min-w-0 rounded-lg border px-3.5 py-3 ${TILE_TONES[tone]} ${className}`}>
      <div className="text-xs font-medium opacity-80">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}

/* ── Bar (stacked horizontal bar with optional marker) ─────────────────── */
export function Bar({ segments, marker, className = 'h-2' }) {
  return (
    <div className={`relative flex w-full overflow-hidden rounded-sm bg-canvas ${className}`}>
      {segments.map((seg, i) => (
        <div
          key={i}
          title={seg.title}
          className={`h-full ${seg.className}`}
          style={{ width: `${Math.max(0, seg.pct)}%` }}
        />
      ))}
      {marker != null && (
        <div
          className="absolute inset-y-0 w-px bg-ink/60"
          style={{ left: `${marker}%` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

/* ── Feedback states ───────────────────────────────────────────────────── */
const NOTICE_TONES = {
  crit: 'border-crit/30 bg-crit-soft text-crit',
  warn: 'border-warn/30 bg-warn-soft text-warn',
  info: 'border-accent/25 bg-accent-soft text-accent',
};

export function Notice({ tone = 'crit', children, action, onDismiss }) {
  return (
    <div
      role={tone === 'crit' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${NOTICE_TONES[tone]}`}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="shrink-0 font-medium underline underline-offset-2"
        >
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded p-0.5 hover:bg-black/5"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong bg-white px-6 py-10 text-center">
      <p className="text-sm font-medium text-ink">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</p>}
    </div>
  );
}

export function LoadingBlock({ children }) {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2.5 py-20 text-sm text-muted"
    >
      <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
      {children}
    </div>
  );
}