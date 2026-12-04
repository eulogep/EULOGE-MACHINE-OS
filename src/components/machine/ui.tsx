import { createContext, useContext, type ReactNode } from "react";
import type { Vue } from "@/lib/machine/types";

const GoContext = createContext<(vue: Vue) => void>(() => {});

export function GoProvider({
  onVue,
  children,
}: {
  onVue: (vue: Vue) => void;
  children: ReactNode;
}) {
  return <GoContext.Provider value={onVue}>{children}</GoContext.Provider>;
}

export function useGo(): (vue: Vue) => void {
  return useContext(GoContext);
}

export function PageHead({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede?: string;
}) {
  return (
    <header className="max-w-2xl space-y-3">
      <p className="font-mono text-xs tracking-widest text-signal uppercase">{kicker}</p>
      <h1 className="text-balance text-3xl font-medium tracking-tight md:text-4xl">{title}</h1>
      {lede ? <p className="text-pretty text-base leading-relaxed text-muted">{lede}</p> : null}
    </header>
  );
}

export function Btn({
  children,
  onClick,
  tone = "ghost",
  type = "button",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: "ghost" | "signal" | "quiet";
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  const tones = {
    ghost: "border border-line bg-surface text-fg hover:bg-raised",
    signal: "bg-signal text-signal-ink hover:opacity-90",
    quiet: "border border-transparent text-muted hover:text-fg",
  };
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <span className="text-sm text-muted">{label}</span>
        <span className="font-mono text-sm tabular-nums">{safe}%</span>
      </div>
      <div
        className="h-1.5 bg-raised"
        role="meter"
        aria-valuenow={safe}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div className="h-full bg-signal" style={{ width: `${safe}%` }} />
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="text-muted">{label}</span>
      {children}
    </label>
  );
}

export const fieldClass =
  "min-h-11 w-full rounded-md border border-line bg-bg px-3 text-sm text-fg";
