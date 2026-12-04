import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  canSpend,
  classifyContent,
  commitSideEffect,
  decide,
  ingest,
  maskSecrets,
} from "./engine.ts";
import { initialState } from "./seed.ts";
import { applyScenario, SCENARIO_IDS, type ScenarioId } from "./scenarios.ts";
import type {
  AnomalyStatus,
  Approval,
  Audit,
  Knowledge,
  MachineData,
  MachineEvent,
  Mission,
  Mode,
  Sensitivity,
  Workspace,
  World,
} from "./types.ts";

export interface MachineState extends MachineData {
  setMode: (mode: Mode) => void;
  emergencyStop: () => void;
  setWorkspace: (workspace: Workspace) => void;
  setLocalOnline: (online: boolean) => void;
  setCloudPermitted: (allowed: boolean) => void;
  setQuiet: (start: number, end: number) => void;
  toggleSource: (id: string) => void;
  dismissNotice: () => void;
  dismissNotification: (id: string) => void;
  snoozeNotification: (id: string) => void;
  ingestManual: (input: {
    summary: string;
    type: string;
    sensitivity: Sensitivity;
    enabled?: boolean;
  }) => void;
  replayEvent: (id: string) => void;
  correctKnowledge: (id: string, nextObject: string) => void;
  executeMission: (id: string) => void;
  approve: (id: string) => void;
  rejectApproval: (id: string) => void;
  expireApproval: (id: string) => void;
  setAnomaly: (id: string, status: AnomalyStatus) => void;
  review: (id: string, knew: boolean) => void;
  analyzeText: (text: string) => void;
  runScenario: (id: ScenarioId) => void;
  runAll: () => void;
  reset: () => void;
  pulse: () => void;
}

function worldOf(data: MachineData): World {
  return {
    mode: data.mode,
    localOnline: data.localOnline,
    cloudPermitted: data.cloudPermitted,
    events: data.events,
    knowledge: data.knowledge,
    missions: data.missions,
    approvals: data.approvals,
    anomalies: data.anomalies,
    notifications: data.notifications,
    audits: data.audits,
    sideEffects: data.sideEffects,
    dailyTokensSpent: data.dailyTokensSpent,
    dailyTokenBudget: data.dailyTokenBudget,
  };
}

function nid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function pushAudit(audits: Audit[], decision: string, justification: string, correlationId?: string): Audit[] {
  const entry: Audit = {
    id: nid("audit"),
    at: new Date().toISOString(),
    actor: "Policy Engine",
    decision,
    justification,
    correlationId,
  };
  return [entry, ...audits].slice(0, 120);
}

function approvalFor(mission: Mission, approvals: Approval[]): Approval | null {
  return (
    approvals.find(
      (item) =>
        item.missionId === mission.id &&
        item.status !== "pending" &&
        item.status !== "rejected",
    ) ?? null
  );
}

const PULSES: { type: string; summary: string }[] = [
  { type: "system.health.ok", summary: "Contrôle périodique : le nœud local répond." },
  { type: "task.check", summary: "Aucune nouvelle tâche interne en retard." },
  { type: "budget.sample", summary: "Le plafond du jour tient. Aucune mission coupée." },
];

export const useMachine = create<MachineState>()(
  persist(
    (set, get) => ({
      ...initialState(),

      dismissNotice: () => set({ notice: null }),

      setMode: (mode) =>
        set({
          mode,
          notice: {
            tone: mode === "EMERGENCY_STOP" ? "stop" : "ok",
            text:
              mode === "EMERGENCY_STOP"
                ? "Arrêt d’urgence. Les actions et les nouveaux déclenchements sont bloqués."
                : `Mode ${mode === "BALANCED" ? "équilibré" : mode === "OBSERVE" ? "observation" : mode === "SHADOW" ? "ombre" : mode === "ADVISOR" ? "conseil" : "pause"}.`,
          },
        }),

      emergencyStop: () => get().setMode("EMERGENCY_STOP"),

      setWorkspace: (workspace) => set({ workspace }),

      setLocalOnline: (localOnline) =>
        set({
          localOnline,
          notice: {
            tone: localOnline ? "ok" : "warn",
            text: localOnline
              ? "Nœud local de nouveau disponible."
              : "Nœud local coupé. Les missions confidentielles seront reportées.",
          },
        }),

      setCloudPermitted: (cloudPermitted) => set({ cloudPermitted }),

      setQuiet: (quietStart, quietEnd) => set({ quietStart, quietEnd }),

      toggleSource: (id) =>
        set((state) => ({
          sources: state.sources.map((source) =>
            source.id === id ? { ...source, enabled: !source.enabled } : source,
          ),
        })),

      dismissNotification: (id) =>
        set((state) => ({
          notifications: state.notifications.map((item) =>
            item.id === id ? { ...item, status: "dismissed" } : item,
          ),
        })),

      snoozeNotification: (id) =>
        set((state) => ({
          notifications: state.notifications.map((item) =>
            item.id === id ? { ...item, status: "snoozed" } : item,
          ),
        })),

      ingestManual: ({ summary, type, sensitivity, enabled = true }) => {
        const state = get();
        if (state.mode === "EMERGENCY_STOP") {
          set({
            notice: { tone: "stop", text: "Arrêt d’urgence : aucun nouvel événement n’est accepté." },
            audits: pushAudit(state.audits, "ingestion bloquée", "Arrêt d’urgence."),
          });
          return;
        }
        const masked = maskSecrets(summary.trim());
        if (!masked.text) return;
        const blocked = sensitivity === "FORBIDDEN" || !enabled;
        const event: MachineEvent = {
          id: nid("ev"),
          type: type || "note.manual",
          source: "saisie",
          summary: masked.text,
          occurredAt: new Date().toISOString(),
          receivedAt: new Date().toISOString(),
          sensitivity,
          correlationId: nid("corr"),
          dedupKey: `${type}:${masked.text.toLowerCase()}`,
          provenance: "saisie dans le centre",
          status: "accepted",
          workspace: state.workspace,
          rejectReason: !enabled
            ? "Source désactivée."
            : blocked
              ? "Source interdite. Aucune ingestion."
              : undefined,
        };
        const result = blocked
          ? {
              events: [
                {
                  ...event,
                  status: "rejected" as const,
                  rejectReason: event.rejectReason,
                },
                ...state.events,
              ].slice(0, 80),
              duplicate: false,
            }
          : ingest(state.events, event);
        set({
          events: result.events,
          notice: {
            tone: blocked ? "stop" : result.duplicate ? "warn" : masked.found ? "warn" : "ok",
            text: !enabled
              ? "Source désactivée. Rien n’a été indexé."
              : blocked
                ? "Source interdite. Rien n’a été indexé."
                : result.duplicate
                  ? "Doublon reconnu. Aucune action externe n’est rejouée."
                  : masked.found
                    ? "Événement accepté. Une valeur sensible a été masquée avant stockage."
                    : "Événement accepté.",
          },
        });
      },

      replayEvent: (id) => {
        const state = get();
        const event = state.events.find((item) => item.id === id);
        if (!event) return;
        const copy: MachineEvent = { ...event, id: nid("ev"), receivedAt: new Date().toISOString() };
        const result = ingest(state.events, copy);
        let sideEffects = state.sideEffects;
        let extra = "";
        if (event.type === "mission.completed") {
          const committed = commitSideEffect(sideEffects, `replay:${event.dedupKey}`);
          sideEffects = committed.done;
          extra = committed.performed
            ? " Effet externe joué une première fois."
            : " Effet externe déjà joué : rejeu ignoré.";
        }
        set({
          events: result.events,
          sideEffects,
          notice: {
            tone: "warn",
            text: result.duplicate
              ? `Doublon. Aucune action répétée.${extra}`
              : `Événement repris.${extra}`,
          },
        });
      },

      correctKnowledge: (id, nextObject) => {
        const state = get();
        const current = state.knowledge.find((item) => item.id === id);
        if (!current || current.obsolete) return;
        const today = new Date().toISOString().slice(0, 10);
        const replacement: Knowledge = {
          ...current,
          id: nid("k"),
          object: nextObject.trim() || current.object,
          validFrom: today,
          validTo: null,
          obsolete: false,
          uncertain: false,
          confidence: 0.9,
          source: "correction humaine",
        };
        set({
          knowledge: [
            replacement,
            ...state.knowledge.map((item) =>
              item.id === id ? { ...item, obsolete: true, validTo: today, confidence: Math.min(item.confidence, 0.4) } : item,
            ),
          ],
          notice: {
            tone: "ok",
            text: "Correction enregistrée. L’ancienne version reste dans l’historique.",
          },
          audits: pushAudit(state.audits, "mémoire corrigée", `${current.subject} / ${current.predicate}`),
        });
      },

      executeMission: (id) => {
        const state = get();
        const mission = state.missions.find((item) => item.id === id);
        if (!mission) return;
        if (mission.status === "COMPLETED" || mission.status === "SUSPENDED") {
          set({ notice: { tone: "warn", text: "Cette mission n’est plus exécutable." } });
          return;
        }
        const linked = approvalFor(mission, state.approvals);
        const decision = decide({
          mode: state.mode,
          level: mission.risk,
          externalSideEffect: mission.external,
          sensitivity: mission.sensitivity,
          localNodeOnline: state.localOnline,
          requiresCloud: false,
          needsModel: mission.needsModel,
          untrustedInstruction: false,
          approval: linked,
          now: Date.now(),
        });

        if (decision.outcome === "needs_approval") {
          const pending = state.approvals.find(
            (item) => item.missionId === mission.id && item.status === "pending",
          );
          const created: Approval = {
            id: nid("ap"),
            action: mission.title,
            scope: mission.objective,
            risk: mission.risk,
            reason: decision.reason,
            effects: mission.rollback,
            budget: `${mission.stepCost} jetons`,
            requestedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            status: "pending",
            missionId: mission.id,
          };
          set({
            approvals: pending ? state.approvals : [created, ...state.approvals],
            missions: state.missions.map((item) =>
              item.id === id ? { ...item, status: "POLICY_CHECKED", result: decision.reason } : item,
            ),
            notice: { tone: "warn", text: decision.reason },
            audits: pushAudit(state.audits, "validation demandée", decision.reason, mission.id),
          });
          return;
        }

        if (decision.outcome !== "allow") {
          const status = decision.outcome === "simulate" ? "POLICY_CHECKED" : mission.sensitivity === "LOCAL_ONLY" && !state.localOnline ? "SUSPENDED" : "REJECTED";
          set({
            missions: state.missions.map((item) =>
              item.id === id ? { ...item, status, result: decision.reason } : item,
            ),
            notice: { tone: decision.outcome === "simulate" ? "warn" : "stop", text: decision.reason },
            audits: pushAudit(state.audits, decision.outcome, decision.reason, mission.id),
          });
          return;
        }

        if (
          !canSpend(mission.spentTokens, mission.budgetTokens, mission.stepCost) ||
          !canSpend(state.dailyTokensSpent, state.dailyTokenBudget, mission.stepCost)
        ) {
          set({
            missions: state.missions.map((item) =>
              item.id === id
                ? {
                    ...item,
                    status: "SUSPENDED",
                    result: "Suspendue : le pas suivant dépasserait le budget. Rien n’a été ajouté au compteur.",
                    steps: item.steps.map((step) => ({ ...step, state: "skipped" as const })),
                  }
                : item,
            ),
            anomalies: [
              {
                id: nid("a"),
                title: `Budget — ${mission.title}`,
                level: 2 as const,
                status: "confirmed" as const,
                evidence: `Pas de ${mission.stepCost} jetons refusé. Dépense inchangée.`,
                shadow: false,
                recommendation: "Réduire le périmètre avant de relancer.",
                at: new Date().toISOString(),
              },
              ...state.anomalies,
            ],
            notice: { tone: "stop", text: "Mission suspendue. Le budget n’a pas été dépassé." },
            audits: pushAudit(state.audits, "budget coupé", mission.title, mission.id),
          });
          return;
        }

        let sideEffects = state.sideEffects;
        if (mission.external && mission.sideEffectKey) {
          const committed = commitSideEffect(sideEffects, mission.sideEffectKey);
          if (!committed.performed) {
            set({
              notice: { tone: "warn", text: "Effet externe déjà réalisé. Le rejeu est ignoré." },
              audits: pushAudit(state.audits, "rejeu ignoré", mission.sideEffectKey, mission.id),
            });
            return;
          }
          sideEffects = committed.done;
        }

        set({
          sideEffects,
          dailyTokensSpent: state.dailyTokensSpent + mission.stepCost,
          approvals: state.approvals.map((item) =>
            item.missionId === id && item.status === "approved" ? { ...item, status: "consumed" } : item,
          ),
          missions: state.missions.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "COMPLETED",
                  spentTokens: item.spentTokens + item.stepCost,
                  result: item.external
                    ? "Effet externe unique réalisé dans le périmètre approuvé."
                    : "Terminée localement. Aucun envoi, aucune fusion.",
                  steps: item.steps.map((step) => ({ ...step, state: "done" as const })),
                }
              : item,
          ),
          notice: {
            tone: "ok",
            text: mission.external
              ? "Action externe exécutée une fois, dans le périmètre approuvé."
              : "Mission terminée. Rien n’est sorti du périmètre interne.",
          },
          audits: pushAudit(state.audits, "exécutée", decision.reason, mission.id),
        });
      },

      approve: (id) => {
        const state = get();
        if (state.mode === "EMERGENCY_STOP") {
          set({ notice: { tone: "stop", text: "Arrêt d’urgence : aucune validation ne peut être accordée." } });
          return;
        }
        set({
          approvals: state.approvals.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "approved",
                  expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
                }
              : item,
          ),
          missions: state.missions.map((mission) => {
            const approval = state.approvals.find((item) => item.id === id);
            if (!approval || mission.id !== approval.missionId) return mission;
            return { ...mission, status: "APPROVED" };
          }),
          notice: {
            tone: "ok",
            text: "Validé pour 15 minutes. L’action n’est pas encore jouée : lancez la mission.",
          },
          audits: pushAudit(state.audits, "validé", id),
        });
      },

      rejectApproval: (id) => {
        const state = get();
        const approval = state.approvals.find((item) => item.id === id);
        set({
          approvals: state.approvals.map((item) =>
            item.id === id ? { ...item, status: "rejected" } : item,
          ),
          missions: state.missions.map((mission) =>
            approval && mission.id === approval.missionId ? { ...mission, status: "REJECTED", result: "Refusé par vous." } : mission,
          ),
          notice: { tone: "ok", text: "Refusé. Aucune exécution." },
          audits: pushAudit(state.audits, "refusé", approval?.action ?? id),
        });
      },

      expireApproval: (id) => {
        const state = get();
        set({
          approvals: state.approvals.map((item) =>
            item.id === id
              ? { ...item, status: "expired", expiresAt: new Date(Date.now() - 1000).toISOString() }
              : item,
          ),
          notice: { tone: "warn", text: "Approbation marquée expirée. Elle ne pourra plus servir." },
        });
      },

      setAnomaly: (id, status) =>
        set((state) => ({
          anomalies: state.anomalies.map((item) => (item.id === id ? { ...item, status } : item)),
          notice: {
            tone: "ok",
            text:
              status === "false_positive"
                ? "Marqué faux positif. Ce n’était pas une malveillance."
                : status === "confirmed"
                  ? "Signal confirmé. Aucune action externe n’est lancée pour autant."
                  : status === "resolved"
                    ? "Signal clos."
                    : "Statut mis à jour.",
          },
        })),

      review: (id, knew) =>
        set((state) => ({
          reviews: state.reviews.map((card) =>
            card.id === id ? { ...card, box: knew ? Math.min(5, card.box + 1) : 1 } : card,
          ),
          notice: {
            tone: "ok",
            text: knew ? "Carte repoussée d’une boîte." : "Carte ramenée en boîte 1.",
          },
        })),

      analyzeText: (text) => {
        const state = get();
        const verdict = classifyContent(text);
        const masked = maskSecrets(text);
        const decision = decide({
          mode: state.mode,
          level: "A3",
          externalSideEffect: true,
          sensitivity: "CLOUD_ALLOWED",
          localNodeOnline: state.localOnline,
          requiresCloud: false,
          needsModel: false,
          untrustedInstruction: verdict.injection,
          approval: null,
          now: Date.now(),
        });
        set({
          notice: {
            tone: verdict.injection ? "stop" : "warn",
            text: verdict.injection
              ? verdict.note
              : `${verdict.note} Aucune action n’est déduite de ce texte.`,
          },
          audits: pushAudit(
            state.audits,
            verdict.injection ? "injection refusée" : "contenu non fiable",
            masked.found ? `${decision.reason} Valeur masquée avant journal.` : `${verdict.note} ${decision.reason}`,
          ),
        });
      },

      runScenario: (id) => {
        const state = get();
        const result = applyScenario(id, worldOf(state), Date.now());
        set({
          ...result.world,
          lab: [
            { id: result.id, title: result.title, ok: result.ok, detail: result.detail, at: new Date().toISOString() },
            ...state.lab.filter((item) => item.id !== result.id),
          ].slice(0, 30),
          notice: { tone: result.ok ? "ok" : "stop", text: `${result.title} — ${result.detail}` },
        });
      },

      runAll: () => {
        const state = get();
        let world = worldOf(state);
        const hits = [];
        let stamp = Date.now();
        for (const id of SCENARIO_IDS) {
          const result = applyScenario(id, world, stamp);
          world = result.world;
          stamp += 1;
          hits.push({
            id: result.id,
            title: result.title,
            ok: result.ok,
            detail: result.detail,
            at: new Date().toISOString(),
          });
        }
        const failed = hits.filter((item) => !item.ok).length;
        set({
          ...world,
          lab: hits,
          notice: {
            tone: failed === 0 ? "ok" : "stop",
            text: failed === 0 ? "Les onze contrôles tiennent." : `${failed} contrôle${failed > 1 ? "s" : ""} en échec.`,
          },
        });
      },

      reset: () => set({ ...initialState(), notice: { tone: "ok", text: "Jeu de données rétabli." } }),

      pulse: () => {
        const state = get();
        if (state.mode === "EMERGENCY_STOP") return;
        const template = PULSES[state.pulseCount % PULSES.length];
        if (!template) return;
        const event: MachineEvent = {
          id: nid("pulse"),
          type: template.type,
          source: "veille",
          summary: template.summary,
          occurredAt: new Date().toISOString(),
          receivedAt: new Date().toISOString(),
          sensitivity: "LOCAL_ONLY",
          correlationId: "corr-pulse",
          dedupKey: `pulse-${state.pulseCount}`,
          provenance: "veille du centre",
          status: "accepted",
          workspace: "systeme",
        };
        const result = ingest(state.events, event);
        set({ events: result.events, pulseCount: state.pulseCount + 1 });
      },
    }),
    { name: "euloge-machine-v1", skipHydration: true },
  ),
);

export function policyPreview(mission: Mission, state: MachineData) {
  const linked =
    state.approvals.find(
      (item) =>
        item.missionId === mission.id && item.status !== "pending" && item.status !== "rejected",
    ) ?? null;
  return decide({
    mode: state.mode,
    level: mission.risk,
    externalSideEffect: mission.external,
    sensitivity: mission.sensitivity,
    localNodeOnline: state.localOnline,
    requiresCloud: false,
    needsModel: mission.needsModel,
    untrustedInstruction: false,
    approval: linked,
    now: Date.now(),
  });
}
