import { useEffect, useState } from "react";
import { Btn, Meter, PageHead, fieldClass } from "@/components/machine/ui";
import { fmt } from "@/lib/machine/engine";
import { policyPreview, useMachine } from "@/lib/machine/store";
import { AGENTS } from "@/lib/machine/types";
import { SCENARIO_IDS, type ScenarioId } from "@/lib/machine/scenarios";

const LABELS: Record<ScenarioId, string> = {
  github: "Pipeline en échec, sans fusion",
  echeance: "Échéance, sans écrire le calendrier",
  budget: "Budget dépassé, mission suspendue",
  secret: "Clé masquée, sans révocation",
  journal: "Journal professionnel isolé",
  contradiction: "Adresse ancienne conservée",
  injection: "Injection refusée",
  local: "Local hors ligne, pas de cloud",
  expiration: "Accord expiré bloqué",
  rejeu: "Rejeu sans double effet",
  isolation: "Aucune fuite entre espaces",
};

export function MissionsView() {
  const state = useMachine();
  return (
    <div className="space-y-10">
      <PageHead
        kicker="Missions"
        title="Un objectif, un plafond, une porte."
        lede="Le rôle propose. Le moteur de politique autorise ou refuse. Ce n’est pas le même composant."
      />
      <ul className="space-y-8">
        {state.missions.map((mission) => {
          const decision = policyPreview(mission, state);
          const closed = mission.status === "COMPLETED" || mission.status === "SUSPENDED";
          const label =
            decision.outcome === "allow"
              ? "Exécuter"
              : decision.outcome === "needs_approval"
                ? "Demander une validation"
                : decision.outcome === "simulate"
                  ? "Simuler, sans exécuter"
                  : "Enregistrer le refus";
          return (
            <li key={mission.id} className="space-y-3 border-t border-line pt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-medium">{mission.title}</h2>
                <span className="font-mono text-xs text-muted uppercase">
                  {mission.role} · {mission.risk} · {mission.status}
                </span>
              </div>
              <p className="text-pretty text-muted">{mission.objective}</p>
              <Meter
                value={(mission.spentTokens / Math.max(1, mission.budgetTokens)) * 100}
                label={`${mission.spentTokens} / ${mission.budgetTokens} jetons`}
              />
              <ul className="space-y-1 text-sm">
                {mission.steps.map((step) => (
                  <li key={step.id} className="text-muted">
                    {step.state === "done" ? "Fait" : step.state === "skipped" ? "Passé" : "À faire"} — {step.label}
                  </li>
                ))}
              </ul>
              <p className="text-sm">
                <span className="text-muted">Si vous lancez maintenant : </span>
                {decision.reason}
              </p>
              <p className="text-sm text-muted">Retour arrière : {mission.rollback}</p>
              {mission.result ? <p className="text-sm">{mission.result}</p> : null}
              {closed ? null : (
                <Btn tone={decision.outcome === "allow" ? "signal" : "ghost"} onClick={() => state.executeMission(mission.id)}>
                  {label}
                </Btn>
              )}
            </li>
          );
        })}
      </ul>
      <section className="space-y-3">
        <h2 className="text-xl font-medium">Rôles</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {AGENTS.map((agent) => (
            <li key={agent.role} className="border-t border-line pt-3">
              <p className="font-medium">{agent.role}</p>
              <p className="text-sm text-muted">{agent.duty}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-medium">Savoir-faire chargés pour cette session</h2>
        <ul className="divide-y divide-line border-y border-line">
          {state.skills.map((skill) => (
            <li key={skill.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm">
              <span>
                {skill.name}
                <span className="text-muted"> — {skill.summary}</span>
              </span>
              <span className="font-mono text-xs text-muted uppercase">
                {skill.status} · {skill.risk}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function ApprovalsView() {
  const state = useMachine();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="space-y-8">
      <PageHead
        kicker="Validations"
        title="Un accord a un périmètre et une heure de fin."
        lede="Autoriser ne lance pas l’action. Il faut ensuite l’exécuter, avant l’expiration."
      />
      <ul className="space-y-8">
        {state.approvals.map((approval) => (
          <li key={approval.id} className="space-y-3 border-t border-line pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-medium">{approval.action}</h2>
              <span className="font-mono text-xs text-muted uppercase">
                {approval.risk} · {approval.status}
              </span>
            </div>
            <p className="text-sm text-muted">{approval.reason}</p>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">Périmètre</dt>
                <dd>{approval.scope}</dd>
              </div>
              <div>
                <dt className="text-muted">Effet</dt>
                <dd>{approval.effects}</dd>
              </div>
              <div>
                <dt className="text-muted">Budget</dt>
                <dd>{approval.budget}</dd>
              </div>
              <div>
                <dt className="text-muted">Échéance</dt>
                <dd className="tabular-nums">{remaining(approval.expiresAt, now)}</dd>
              </div>
            </dl>
            {approval.status === "pending" ? (
              <div className="flex flex-wrap gap-2">
                <Btn tone="signal" onClick={() => state.approve(approval.id)}>
                  Autoriser 15 min
                </Btn>
                <Btn onClick={() => state.rejectApproval(approval.id)}>Refuser</Btn>
              </div>
            ) : null}
            {approval.status === "approved" ? (
              <Btn onClick={() => state.expireApproval(approval.id)}>Simuler l’expiration</Btn>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function remaining(expiresAt: string, now: number | null): string {
  if (now === null) return fmt(expiresAt);
  const delta = new Date(expiresAt).getTime() - now;
  if (delta <= 0) return "expirée";
  const minutes = Math.floor(delta / 60000);
  const seconds = Math.floor((delta % 60000) / 1000);
  return `${minutes} min ${String(seconds).padStart(2, "0")} s`;
}

export function SecurityView() {
  const state = useMachine();
  const [text, setText] = useState("");
  return (
    <div className="space-y-10">
      <PageHead
        kicker="Sécurité"
        title="Le doute refuse. L’arrêt est immédiat."
        lede="Aucune révocation, aucun paiement, aucune coupure de service n’est lancée depuis cet écran."
      />
      <section className="space-y-3 border-y border-line py-5">
        <h2 className="text-xl font-medium">Arrêt d’urgence</h2>
        <p className="max-w-2xl text-sm text-muted">
          Bloque les actions et les nouveaux signaux. Vous pouvez encore lire. Reprendre se fait en observation, pas en mode équilibré.
        </p>
        <Btn tone="signal" onClick={() => state.emergencyStop()} disabled={state.mode === "EMERGENCY_STOP"}>
          Arrêter maintenant
        </Btn>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-medium">Sources</h2>
        <ul className="divide-y divide-line border-y border-line">
          {state.sources.map((source) => (
            <li key={source.id} className="space-y-1 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium">{source.name}</h3>
                <span className="font-mono text-xs text-muted uppercase">
                  {source.enabled ? "ouverte" : "fermée"} · {source.sensitivity}
                </span>
              </div>
              <p className="text-sm text-muted">{source.note}</p>
            </li>
          ))}
        </ul>
      </section>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          state.analyzeText(text);
          setText("");
        }}
      >
        <h2 className="text-xl font-medium">Coller un contenu externe</h2>
        <p className="text-sm text-muted">Un document peut demander n’importe quoi. Cela ne devient pas un ordre.</p>
        <textarea
          className={`${fieldClass} min-h-28 py-3`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label="Contenu externe"
        />
        <Btn type="submit" disabled={!text.trim()}>
          Classer
        </Btn>
      </form>
      <section className="space-y-3">
        <h2 className="text-xl font-medium">Journal des décisions</h2>
        <ul className="divide-y divide-line border-y border-line">
          {state.audits.slice(0, 12).map((audit) => (
            <li key={audit.id} className="space-y-1 py-3">
              <p className="font-mono text-xs text-muted tabular-nums">{fmt(audit.at)} · {audit.actor}</p>
              <p className="font-medium">{audit.decision}</p>
              <p className="text-sm text-muted">{audit.justification}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function ProofsView() {
  const state = useMachine();
  return (
    <div className="space-y-8">
      <PageHead
        kicker="Preuves"
        title="Onze contrôles, les vrais moteurs."
        lede="Chaque ligne appelle la politique, la mémoire ou le compteur. Ce n’est pas un scénario filmé."
      />
      <Btn tone="signal" onClick={() => state.runAll()}>
        Tout vérifier
      </Btn>
      <ul className="divide-y divide-line border-y border-line">
        {SCENARIO_IDS.map((id) => {
          const hit = state.lab.find((item) => item.id === id);
          return (
            <li key={id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{LABELS[id]}</p>
                <p className="text-sm text-muted">
                  {hit ? (hit.ok ? `Vérifié — ${hit.detail}` : `Échec — ${hit.detail}`) : "Pas encore lancé."}
                </p>
              </div>
              <Btn onClick={() => state.runScenario(id)}>Lancer</Btn>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
