import { useEffect, useMemo, useState } from "react";
import { Btn, Field, Meter, PageHead, fieldClass, useGo } from "@/components/machine/ui";
import {
  anomalyLabel,
  currentFacts,
  decisionHeadline,
  fmt,
  inQuietHours,
  matchesFact,
  visibleKnowledge,
} from "@/lib/machine/engine";
import { useMachine } from "@/lib/machine/store";
import {
  SENSITIVITY_LABEL,
  WORKSPACE_LABEL,
  type Vue,
} from "@/lib/machine/types";

export function Overview() {
  const go = useGo();
  const state = useMachine();
  const [quiet, setQuiet] = useState<boolean | null>(null);
  const decisions = useMemo(() => {
    const rows: { id: string; title: string; why: string; evidence: string; action: string; vue: Vue }[] = [];
    for (const approval of state.approvals.filter((item) => item.status === "pending")) {
      rows.push({
        id: approval.id,
        title: approval.action,
        why: approval.reason,
        evidence: approval.effects,
        action: "Valider ou refuser",
        vue: "validations",
      });
    }
    for (const anomaly of state.anomalies.filter(
      (item) => item.status === "detected" || item.status === "confirmed",
    )) {
      rows.push({
        id: anomaly.id,
        title: anomaly.title,
        why: anomaly.recommendation,
        evidence: anomaly.evidence,
        action: "Qualifier le signal",
        vue: "intelligence",
      });
    }
    return rows;
  }, [state.approvals, state.anomalies]);

  useEffect(() => {
    setQuiet(inQuietHours(new Date().getHours(), state.quietStart, state.quietEnd));
  }, [state.quietStart, state.quietEnd]);

  const pct = Math.round((state.dailyTokensSpent / state.dailyTokenBudget) * 100);
  const openMissions = state.missions.filter(
    (item) => item.status !== "COMPLETED" && item.status !== "REJECTED" && item.status !== "FAILED",
  );

  return (
    <div className="space-y-10">
      <PageHead
        kicker="Journal du 4 décembre"
        title={decisionHeadline(decisions.length)}
        lede={
          decisions.length === 0
            ? "Aucun signal n’exige un arbitrage. La veille continue en lecture."
            : "Le reste est déjà trié. Rien n’a été envoyé, fusionné, ni payé."
        }
      />
      {quiet ? (
        <p className="text-sm text-muted">Heures silencieuses. Les messages restent ici, rien n’est poussé.</p>
      ) : null}

      {decisions.length > 0 ? (
        <ol className="divide-y divide-line border-y border-line">
          {decisions.map((item, index) => (
            <li key={item.id}>
              <button type="button" onClick={() => go(item.vue)} className="flex w-full flex-col gap-2 py-5 text-left">
                <span className="font-mono text-xs text-muted">0{index + 1}</span>
                <span className="text-lg font-medium">{item.title}</span>
                <span className="text-pretty text-sm text-muted">{item.why}</span>
                <span className="text-pretty text-sm">
                  <span className="font-mono text-xs tracking-wide text-signal uppercase">Preuve </span>
                  {item.evidence}
                </span>
                <span className="text-sm">{item.action}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}

      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-lg bg-line sm:grid-cols-3">
        <Stat k="Budget du jour" v={`${pct}%`} d={`${state.dailyTokensSpent.toLocaleString("fr-FR")} / ${state.dailyTokenBudget.toLocaleString("fr-FR")} jetons`} />
        <Stat k="Missions ouvertes" v={String(openMissions.length)} d="proposées ou en attente, pas lancées seules" />
        <Stat k="Effets externes" v={String(state.sideEffects.length)} d="chaque clé ne peut être jouée qu’une fois" />
      </dl>

      <section className="space-y-4">
        <h2 className="text-xl font-medium">Messages</h2>
        <ul className="divide-y divide-line border-y border-line">
          {state.notifications.filter((item) => item.status === "open" || item.status === "held").map((item) => (
            <li key={item.id} className="space-y-2 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium">{item.title}</h3>
                <span className="font-mono text-xs text-muted uppercase">{item.urgency}</span>
              </div>
              <p className="text-sm text-muted">Pourquoi : {item.why}</p>
              <p className="text-sm">Source : {item.source}. Si vous ne faites rien : {item.inaction}</p>
              <div className="flex flex-wrap gap-2">
                <Btn onClick={() => state.dismissNotification(item.id)}>Ignorer</Btn>
                <Btn tone="quiet" onClick={() => state.snoozeNotification(item.id)}>Reporter</Btn>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Meter value={pct} label="Plafond de jetons" />
      <p className="max-w-2xl text-sm leading-relaxed text-muted">
        Les moteurs de politique, de dédoublonnage et de mémoire tournent dans cette session, sur un jeu de données.
        Aucun dépôt, compte ou banque n’est connecté.
      </p>
    </div>
  );
}

function Stat({ k, v, d }: { k: string; v: string; d: string }) {
  return (
    <div className="bg-surface p-4">
      <dt className="text-sm text-muted">{k}</dt>
      <dd className="mt-2 font-mono text-2xl tabular-nums">{v}</dd>
      <dd className="mt-1 text-sm text-muted">{d}</dd>
    </div>
  );
}

const TYPES = ["tous", "github.pipeline.failed", "learning.review.due", "budget.threshold.reached", "security.secret.detected", "system.health.ok", "note.manual"];

export function FluxView() {
  const state = useMachine();
  const [filter, setFilter] = useState("tous");
  const [summary, setSummary] = useState("");
  const [type, setType] = useState("note.manual");
  const [sourceId, setSourceId] = useState(state.sources[0]?.id ?? "notes");
  const source = state.sources.find((item) => item.id === sourceId) ?? state.sources[0];
  const rows = state.events.filter((event) => filter === "tous" || event.type === filter);

  return (
    <div className="space-y-8">
      <PageHead
        kicker="Perception"
        title="Ce qui est entré, et ce qui a été refusé."
        lede="Un même signal deux fois ne produit pas deux actions. L’arrêt d’urgence ferme l’entrée."
      />

      <form
        className="space-y-4 border-y border-line py-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!source) return;
          state.ingestManual({
            summary,
            type,
            sensitivity: source.sensitivity,
            enabled: source.enabled,
          });
          setSummary("");
        }}
      >
        <Field label="Déposer un signal">
          <input
            className={fieldClass}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder="Résumé, sans secret en clair si vous pouvez l’éviter"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <input className={fieldClass} value={type} onChange={(event) => setType(event.target.value)} />
          </Field>
          <Field label="Source">
            <select className={fieldClass} value={sourceId} onChange={(event) => setSourceId(event.target.value)}>
              {state.sources.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Btn type="submit" tone="signal" disabled={!summary.trim()}>
          Déposer
        </Btn>
      </form>

      <div className="flex max-w-full gap-2 overflow-x-auto">
        {TYPES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={`min-h-11 shrink-0 rounded-md px-3 font-mono text-xs ${
              filter === item ? "bg-signal text-signal-ink" : "border border-line text-muted"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <ul className="divide-y divide-line border-y border-line">
        {rows.length === 0 ? <li className="py-6 text-sm text-muted">Aucun événement pour ce filtre.</li> : null}
        {rows.map((event) => (
          <li key={event.id} className="space-y-2 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono text-xs text-signal">{event.type}</p>
              <p className="font-mono text-xs text-muted tabular-nums">{fmt(event.receivedAt)}</p>
            </div>
            <p className="text-pretty">{event.summary}</p>
            <p className="text-sm text-muted">
              {event.status === "accepted" ? "Accepté" : event.status === "duplicate" ? "Doublon" : "Refusé"}
              {" · "}
              {SENSITIVITY_LABEL[event.sensitivity]}
              {" · "}
              {WORKSPACE_LABEL[event.workspace]}
              {" · "}
              {event.provenance}
            </p>
            {event.rejectReason ? <p className="text-sm">{event.rejectReason}</p> : null}
            <p className="font-mono text-xs text-muted">corrélation {event.correlationId}</p>
            <Btn tone="quiet" onClick={() => state.replayEvent(event.id)}>
              Rejouer
            </Btn>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MemoryView() {
  const state = useMachine();
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const pool = visibleKnowledge(state.knowledge, state.workspace);
  const facts = (history ? pool.filter((item) => matchesFact(item, query)) : currentFacts(pool, query)).slice(0, 20);
  const hidden = state.knowledge.length - pool.length;

  return (
    <div className="space-y-8">
      <PageHead
        kicker="Mémoire"
        title="Ce qui est tenu pour vrai, et depuis quand."
        lede={`Espace ${WORKSPACE_LABEL[state.workspace].toLowerCase()}. ${hidden > 0 ? `${hidden} fait${hidden > 1 ? "s" : ""} restreint${hidden > 1 ? "s" : ""} restent hors de cet espace.` : "Rien de restreint n’est masqué ici."}`}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          className={fieldClass}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un fait"
          aria-label="Rechercher un fait"
        />
        <button
          type="button"
          aria-pressed={history}
          onClick={() => setHistory((value) => !value)}
          className="min-h-11 shrink-0 rounded-md border border-line px-4 text-sm"
        >
          {history ? "Historique inclus" : "Actuels seulement"}
        </button>
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {facts.length === 0 ? <li className="py-6 text-sm text-muted">Aucun fait pour cette recherche.</li> : null}
        {facts.map((fact) => (
          <li key={fact.id} className="space-y-2 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-medium">
                {fact.subject} <span className="text-muted">· {fact.predicate}</span>
              </h2>
              <span className="font-mono text-xs text-signal uppercase">
                {fact.obsolete || fact.validTo ? "Obsolète" : fact.uncertain ? "Incertain" : "Actuel"}
              </span>
            </div>
            <p className="text-pretty text-lg">{fact.object}</p>
            <p className="text-sm text-muted">
              Valide {fact.validFrom}
              {fact.validTo ? ` → ${fact.validTo}` : " → maintenant"} · source {fact.source} · confiance {Math.round(fact.confidence * 100)} %
            </p>
            {!fact.obsolete && fact.validTo === null ? (
              edit === fact.id ? (
                <form
                  className="flex flex-col gap-2 sm:flex-row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    state.correctKnowledge(fact.id, draft);
                    setEdit(null);
                    setDraft("");
                  }}
                >
                  <input className={fieldClass} value={draft} onChange={(event) => setDraft(event.target.value)} aria-label="Nouvelle formulation" />
                  <Btn type="submit" tone="signal">Enregistrer</Btn>
                </form>
              ) : (
                <Btn
                  tone="quiet"
                  onClick={() => {
                    setEdit(fact.id);
                    setDraft(fact.object);
                  }}
                >
                  Corriger
                </Btn>
              )
            ) : (
              <p className="text-sm text-muted">Conservé comme trace. Non présenté comme un fait actuel.</p>
            )}
          </li>
        ))}
      </ul>
      <section className="space-y-3">
        <h2 className="text-xl font-medium">Relations</h2>
        <ul className="space-y-2 text-sm">
          {state.relations.map((relation) => (
            <li key={relation.id}>
              {relation.from} <span className="text-muted">{relation.kind}</span> {relation.to}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function IntelView() {
  const state = useMachine();
  return (
    <div className="space-y-10">
      <PageHead
        kicker="Intelligence"
        title="Des hypothèses, pas des certitudes."
        lede="Chaque prévision dit sa méthode, son doute, et quand elle doit être relue. Rien ici ne note une personne."
      />
      <ul className="space-y-8">
        {state.predictions.map((item) => (
          <li key={item.id} className="space-y-3 border-t border-line pt-5">
            <p className="font-mono text-xs text-signal uppercase">
              {Math.round(item.confidence * 100)} % · indication, pas une certitude
            </p>
            <h2 className="text-balance text-xl font-medium">{item.hypothesis}</h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Info k="Sources" v={item.sources} />
              <Info k="Horizon" v={item.horizon} />
              <Info k="Méthode" v={item.method} />
              <Info k="Facteurs" v={item.factors} />
              <Info k="Alternative" v={item.alternatives} />
              <Info k="Impact" v={item.impact} />
              <Info k="Action proposée" v={item.action} />
              <Info k="Relire" v={`${item.reevaluate} · expire ${fmt(item.expires)}`} />
            </dl>
          </li>
        ))}
      </ul>
      <section className="space-y-4">
        <h2 className="text-xl font-medium">Signaux</h2>
        <ul className="divide-y divide-line border-y border-line">
          {state.anomalies.map((item) => (
            <li key={item.id} className="space-y-3 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium">{item.title}</h3>
                <span className="font-mono text-xs text-muted uppercase">
                  niveau {item.level} · {anomalyLabel(item.status)}
                </span>
              </div>
              <p className="text-sm text-muted">Preuve : {item.evidence}</p>
              <p className="text-sm">{item.recommendation}</p>
              <div className="flex flex-wrap gap-2">
                <Btn onClick={() => state.setAnomaly(item.id, "confirmed")}>Confirmer</Btn>
                <Btn onClick={() => state.setAnomaly(item.id, "false_positive")}>Faux positif</Btn>
                <Btn tone="quiet" onClick={() => state.setAnomaly(item.id, "resolved")}>Clore</Btn>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-muted">{k}</dt>
      <dd className="text-pretty">{v}</dd>
    </div>
  );
}
