import { useEffect, useState } from "react";
import { Btn, Meter, PageHead, fieldClass } from "@/components/machine/ui";
import { routeTask, visibleKnowledge, type RouteInput } from "@/lib/machine/engine";
import { useMachine } from "@/lib/machine/store";
import {
  MODE_LABEL,
  MODES,
  WORKSPACE_LABEL,
  type Mode,
  type UsagePoint,
} from "@/lib/machine/types";

const MODE_HELP: Record<Mode, string> = {
  OBSERVE: "Lit et classe. N’agit pas.",
  SHADOW: "Détecte et simule. N’exécute pas.",
  ADVISOR: "Prépare. Demande avant d’agir.",
  BALANCED: "Joue les actions internes déjà permises. Le reste attend.",
  PAUSED: "Suspend les missions et l’exécution.",
  EMERGENCY_STOP: "Bloque tout, sauf la lecture.",
};

export function ProjectsView() {
  const projects = useMachine((state) => state.projects);
  return (
    <div className="space-y-8">
      <PageHead
        kicker="Projets"
        title="Quatre lignes, pas un miroir de GitHub."
        lede="Inventaire local. Aucun dépôt distant n’est lu depuis cette session."
      />
      <ul className="space-y-8">
        {projects.map((project) => (
          <li key={project.id} className="space-y-3 border-t border-line pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-medium">{project.name}</h2>
              <span className="font-mono text-xs text-muted uppercase">{project.state}</span>
            </div>
            <Meter value={project.progress} label="Avancement de cette session" />
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Item k="Activité" v={project.activity} />
              <Item k="Déploiement" v={project.deploy} />
              <Item k="Risque" v={project.risk} />
              <Item k="Suite" v={project.next} />
              <Item k="Dette" v={project.debt} />
              <Item k="Tests" v={project.tests} />
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-muted">{k}</dt>
      <dd className="text-pretty">{v}</dd>
    </div>
  );
}

export function LearningView() {
  const state = useMachine();
  const [open, setOpen] = useState<string | null>(null);
  const cards = state.reviews;
  const facts = visibleKnowledge(state.knowledge, state.workspace).filter(
    (item) => item.predicate === "objectif" || item.predicate === "échéance",
  );

  return (
    <div className="space-y-10">
      <PageHead
        kicker="Études et travail"
        title="Une carte, un objectif, pas un second campus."
        lede="La répétition espacée reste locale. Learning OS n’est pas recopié ici."
      />
      <ul className="space-y-3">
        {facts.length === 0 ? <li className="text-sm text-muted">Aucun objectif dans cet espace.</li> : null}
        {facts.map((fact) => (
          <li key={fact.id} className="border-t border-line pt-3">
            <p className="text-sm text-muted">{fact.subject}</p>
            <p>{fact.object}</p>
          </li>
        ))}
      </ul>
      <ul className="space-y-6">
        {cards.map((card) => {
          const shown = open === card.id;
          return (
            <li key={card.id} className="space-y-3 border-t border-line pt-5">
              <p className="font-mono text-xs text-muted uppercase">Boîte {card.box} · due {card.due}</p>
              <h2 className="text-balance text-xl font-medium">{shown ? card.answer : card.prompt}</h2>
              <div className="flex flex-wrap gap-2">
                <Btn onClick={() => setOpen(shown ? null : card.id)}>{shown ? "Revoir la question" : "Retourner"}</Btn>
                {shown ? (
                  <>
                    <Btn tone="signal" onClick={() => state.review(card.id, true)}>Je savais</Btn>
                    <Btn onClick={() => state.review(card.id, false)}>À revoir</Btn>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const PROBES: { id: string; label: string; input: RouteInput }[] = [
  {
    id: "rule",
    label: "Seuil de budget",
    input: {
      deterministic: true,
      cached: false,
      simpleLookup: false,
      complexity: "low",
      sensitivity: "CLOUD_ALLOWED",
      localOnline: true,
      cloudPermitted: true,
    },
  },
  {
    id: "lookup",
    label: "Retrouver une note",
    input: {
      deterministic: false,
      cached: false,
      simpleLookup: true,
      complexity: "low",
      sensitivity: "CLOUD_ALLOWED",
      localOnline: true,
      cloudPermitted: true,
    },
  },
  {
    id: "cache",
    label: "Résumé déjà calculé",
    input: {
      deterministic: false,
      cached: true,
      simpleLookup: false,
      complexity: "high",
      sensitivity: "CLOUD_ALLOWED",
      localOnline: true,
      cloudPermitted: true,
    },
  },
  {
    id: "local",
    label: "Note confidentielle, nœud coupé",
    input: {
      deterministic: false,
      cached: false,
      simpleLookup: false,
      complexity: "high",
      sensitivity: "LOCAL_ONLY",
      localOnline: false,
      cloudPermitted: true,
    },
  },
];

export function CostsView() {
  const state = useMachine();
  const [probe, setProbe] = useState<string | null>(null);
  const pct = Math.round((state.dailyTokensSpent / state.dailyTokenBudget) * 100);
  const chosen = PROBES.find((item) => item.id === probe);
  const route = chosen ? routeTask(chosen.input) : null;

  return (
    <div className="space-y-10">
      <PageHead
        kicker="Coûts"
        title="Un seul compteur."
        lede="Token OS est la couche de budget. Ce centre n’en ouvre pas une deuxième. Les chiffres sont un jeu de données."
      />
      <Meter value={pct} label="Plafond du jour" />
      <UsageChart data={state.usage} />
      <section className="space-y-4">
        <h2 className="text-xl font-medium">Ordre de routage</h2>
        <p className="text-sm text-muted">Règle, puis recherche, puis cache, puis modèle local, puis cloud si la confidentialité le permet.</p>
        <div className="flex flex-wrap gap-2">
          {PROBES.map((item) => (
            <Btn key={item.id} tone={probe === item.id ? "signal" : "ghost"} onClick={() => setProbe(item.id)}>
              {item.label}
            </Btn>
          ))}
        </div>
        {route ? <p className="text-pretty">{route.label}</p> : null}
      </section>
      <ul className="space-y-2 text-sm text-muted">
        <li>Cache du jour : {state.usage[state.usage.length - 1]?.cacheHits ?? 0} réutilisations sur le jeu de données.</li>
        <li>Coût affiché du jour : {state.usage[state.usage.length - 1]?.costEur.toLocaleString("fr-FR")} €, indicatif.</li>
        <li>Fonction encore absente : un vrai fournisseur, avec ses prix vérifiés. Rien n’est appelé.</li>
      </ul>
    </div>
  );
}

function UsageChart({ data }: { data: UsagePoint[] }) {
  const [mod, setMod] = useState<typeof import("recharts") | null>(null);
  useEffect(() => {
    let live = true;
    void import("recharts").then((loaded) => {
      if (live) setMod(loaded);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!mod) return <div className="h-40 rounded-lg bg-surface" />;
  const { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } = mod;
  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="day" tick={{ fill: "var(--color-muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Area dataKey="tokens" stroke="var(--color-signal)" fill="var(--color-signal)" fillOpacity={0.18} strokeWidth={1.5} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SettingsView() {
  const state = useMachine();
  return (
    <div className="space-y-10">
      <PageHead
        kicker="Réglages"
        title="Ce que la machine a le droit de faire."
        lede="Le mode change la politique tout de suite. Il ne donne pas de nouveaux privilèges au modèle."
      />
      <fieldset className="space-y-2">
        <legend className="mb-3 text-xl font-medium">Mode</legend>
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={state.mode === mode}
            onClick={() => state.setMode(mode)}
            className={`flex min-h-11 w-full flex-col items-start gap-1 rounded-md px-3 py-3 text-left sm:flex-row sm:items-baseline sm:justify-between ${
              state.mode === mode ? "bg-raised" : "hover:bg-surface"
            }`}
          >
            <span>{MODE_LABEL[mode]}</span>
            <span className="text-sm text-muted">{MODE_HELP[mode]}</span>
          </button>
        ))}
      </fieldset>

      <section className="space-y-3">
        <h2 className="text-xl font-medium">Nœuds</h2>
        <Toggle on={state.localOnline} label="Nœud local disponible" onClick={() => state.setLocalOnline(!state.localOnline)} />
        <Toggle on={state.cloudPermitted} label="Cloud permis pour les données déjà autorisées" onClick={() => state.setCloudPermitted(!state.cloudPermitted)} />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="text-muted">Silence à partir de</span>
          <input
            className={fieldClass}
            type="number"
            min={0}
            max={23}
            value={state.quietStart}
            onChange={(event) => state.setQuiet(Number(event.target.value), state.quietEnd)}
          />
        </label>
        <label className="space-y-2 text-sm">
          <span className="text-muted">Silence jusqu’à</span>
          <input
            className={fieldClass}
            type="number"
            min={0}
            max={23}
            value={state.quietEnd}
            onChange={(event) => state.setQuiet(state.quietStart, Number(event.target.value))}
          />
        </label>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-medium">Sources</h2>
        <ul className="divide-y divide-line border-y border-line">
          {state.sources.map((source) => (
            <li key={source.id} className="space-y-2 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{source.name}</p>
                  <p className="text-sm text-muted">{source.note}</p>
                </div>
                <button
                  type="button"
                  aria-pressed={source.enabled}
                  onClick={() => state.toggleSource(source.id)}
                  className="min-h-11 rounded-md border border-line px-4 text-sm"
                >
                  {source.enabled ? "Ouverte" : "Fermée"}
                </button>
              </div>
              {source.sensitivity === "FORBIDDEN" ? (
                <p className="text-sm">Même ouverte, la politique refuse cette source.</p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 text-sm">
        <h2 className="text-xl font-medium">Ce qui est réel ici</h2>
        <p>Vérifié dans cette session : politique, dédoublonnage, mémoire datée, isolation, masquage, plafond, refus d’injection.</p>
        <p className="text-muted">
          Reporté : VPS, dépôts distants, banque, modèles cloud, Graphiti, files lourdes, caméra. Espace actif : {WORKSPACE_LABEL[state.workspace]}.
        </p>
      </section>

      <Btn onClick={() => state.reset()}>Rétablir le jeu de données</Btn>
    </div>
  );
}

function Toggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="flex min-h-11 w-full items-center justify-between gap-4 rounded-md border border-line px-4 text-left text-sm"
    >
      <span>{label}</span>
      <span className="font-mono text-xs text-muted uppercase">{on ? "oui" : "non"}</span>
    </button>
  );
}
