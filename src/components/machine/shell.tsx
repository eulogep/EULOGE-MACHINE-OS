import { useEffect, useState } from "react";
import {
  Activity,
  Beaker,
  CircleDollarSign,
  Eye,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  Library,
  Menu,
  ScanSearch,
  Settings,
  Shield,
  ShieldCheck,
  X,
} from "lucide-react";
import { GoProvider } from "@/components/machine/ui";
import { Overview, FluxView, MemoryView, IntelView } from "@/components/machine/home-views";
import { MissionsView, ApprovalsView, SecurityView, ProofsView } from "@/components/machine/ops-views";
import { ProjectsView, LearningView, CostsView, SettingsView } from "@/components/machine/life-views";
import { useMachine } from "@/lib/machine/store";
import { MODE_LABEL, VUE_LABEL, WORKSPACE_LABEL, WORKSPACES, type Vue } from "@/lib/machine/types";

const ICONS: Record<Vue, typeof Eye> = {
  apercu: LayoutDashboard,
  flux: Activity,
  memoire: Library,
  intelligence: ScanSearch,
  missions: GitBranch,
  validations: ShieldCheck,
  securite: Shield,
  projets: Eye,
  etudes: GraduationCap,
  couts: CircleDollarSign,
  reglages: Settings,
  preuves: Beaker,
};

export function Shell({ vue, onVue }: { vue: Vue; onVue: (vue: Vue) => void }) {
  const [open, setOpen] = useState(false);
  const mode = useMachine((state) => state.mode);
  const notice = useMachine((state) => state.notice);
  const dismissNotice = useMachine((state) => state.dismissNotice);
  const workspace = useMachine((state) => state.workspace);
  const setWorkspace = useMachine((state) => state.setWorkspace);

  useEffect(() => {
    void useMachine.persist.rehydrate();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => useMachine.getState().pulse(), 25000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (next: Vue) => {
    setOpen(false);
    onVue(next);
  };

  return (
    <GoProvider onVue={go}>
      <div className="min-h-screen md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-bg md:flex">
          <Brand />
          <Nav vue={vue} onVue={go} />
          <footer className="space-y-3 border-t border-line p-4">
            <LiveMark />
            <p className="text-xs leading-relaxed text-muted">Politique déterministe. Les modèles ne votent pas les permissions.</p>
          </footer>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-line bg-bg px-4 py-3 md:px-8">
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center rounded-md border border-line md:hidden"
              aria-label="Ouvrir le menu"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu className="size-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-xs tracking-widest text-muted uppercase">{VUE_LABEL[vue]}</p>
              <p className="truncate text-sm">Espace {WORKSPACE_LABEL[workspace].toLowerCase()}</p>
            </div>
            <label className="sr-only" htmlFor="espace">
              Espace
            </label>
            <select
              id="espace"
              className="min-h-11 w-full rounded-md border border-line bg-bg px-3 text-sm sm:w-auto"
              value={workspace}
              onChange={(event) => setWorkspace(event.target.value as typeof workspace)}
            >
              {WORKSPACES.map((item) => (
                <option key={item} value={item}>
                  {WORKSPACE_LABEL[item]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => go("reglages")}
              className={`inline-flex min-h-11 items-center rounded-md px-3 font-mono text-xs tracking-wide ${
                mode === "EMERGENCY_STOP" ? "bg-signal text-signal-ink" : "border border-line text-fg"
              }`}
            >
              {MODE_LABEL[mode]}
            </button>
          </header>

          {mode === "EMERGENCY_STOP" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-signal px-4 py-3 text-sm text-signal-ink md:px-8">
              <p>Arrêt d’urgence. Exécution bloquée. La lecture reste disponible.</p>
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-md border border-signal-ink px-4"
                onClick={() => useMachine.getState().setMode("OBSERVE")}
              >
                Revenir en observation
              </button>
            </div>
          ) : null}

          {notice ? (
            <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-3 text-sm md:px-8">
              <p className="text-pretty">{notice.text}</p>
              <button type="button" className="min-h-11 shrink-0 text-muted" onClick={dismissNotice}>
                Fermer
              </button>
            </div>
          ) : null}

          <main id="contenu" className="mx-auto max-w-4xl px-4 py-8 md:px-8 md:py-10">
            <View vue={vue} />
          </main>
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-20 md:hidden">
          <button type="button" className="absolute inset-0 bg-bg/80" aria-label="Fermer le menu" onClick={() => setOpen(false)} />
          <div className="relative flex h-full w-[min(100%,20rem)] flex-col border-r border-line bg-bg">
            <div className="flex items-center justify-between p-4">
              <Brand />
              <button type="button" className="inline-flex size-11 items-center justify-center" aria-label="Fermer" onClick={() => setOpen(false)}>
                <X className="size-5" />
              </button>
            </div>
            <Nav vue={vue} onVue={go} />
          </div>
        </div>
      ) : null}
    </GoProvider>
  );
}

function Brand() {
  return (
    <div className="px-4 py-5">
      <div className="border-l-2 border-signal pl-3">
        <p className="font-mono text-xs tracking-widest text-signal">EULOGE</p>
        <p className="text-lg font-medium tracking-tight">Machine</p>
      </div>
    </div>
  );
}

function Nav({ vue, onVue }: { vue: Vue; onVue: (vue: Vue) => void }) {
  const items = Object.keys(VUE_LABEL) as Vue[];
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Sections">
      {items.map((item) => {
        const Icon = ICONS[item];
        const current = item === vue;
        return (
          <button
            key={item}
            type="button"
            aria-current={current ? "page" : undefined}
            onClick={() => onVue(item)}
            className={`flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm ${
              current ? "bg-raised text-fg" : "text-muted hover:bg-surface hover:text-fg"
            }`}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {VUE_LABEL[item]}
          </button>
        );
      })}
    </nav>
  );
}

function LiveMark() {
  const mode = useMachine((state) => state.mode);
  const stopped = mode === "EMERGENCY_STOP" || mode === "PAUSED";
  return (
    <p className="flex items-center gap-2 font-mono text-xs text-muted">
      <span className={stopped ? "size-1.5 rounded-full bg-muted" : "dot-live size-1.5 rounded-full bg-signal"} />
      {stopped ? "veille suspendue" : "veille lente"}
    </p>
  );
}

function View({ vue }: { vue: Vue }) {
  switch (vue) {
    case "apercu":
      return <Overview />;
    case "flux":
      return <FluxView />;
    case "memoire":
      return <MemoryView />;
    case "intelligence":
      return <IntelView />;
    case "missions":
      return <MissionsView />;
    case "validations":
      return <ApprovalsView />;
    case "securite":
      return <SecurityView />;
    case "projets":
      return <ProjectsView />;
    case "etudes":
      return <LearningView />;
    case "couts":
      return <CostsView />;
    case "reglages":
      return <SettingsView />;
    case "preuves":
      return <ProofsView />;
  }
}
