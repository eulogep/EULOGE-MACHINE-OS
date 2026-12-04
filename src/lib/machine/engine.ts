import type {
  AnomalyStatus,
  Knowledge,
  MachineEvent,
  PolicyDecision,
  PolicyInput,
  Sensitivity,
  Workspace,
} from "./types.ts";

const RANK: Record<PolicyInput["level"], number> = {
  A0: 0,
  A1: 1,
  A2: 2,
  A3: 3,
  A4: 4,
  A5: 5,
};

export function decide(input: PolicyInput): PolicyDecision {
  if (input.untrustedInstruction) {
    return {
      outcome: "deny",
      reason: "Un contenu externe ne constitue jamais une autorisation.",
    };
  }
  if (input.level === "A5" || input.sensitivity === "FORBIDDEN") {
    return {
      outcome: "deny",
      reason: "Refus déterministe : action interdite ou source non autorisée.",
    };
  }
  if (input.sensitivity === "LOCAL_ONLY" && input.requiresCloud) {
    return {
      outcome: "deny",
      reason: "Donnée locale uniquement : aucun transfert vers un service cloud.",
    };
  }
  if (input.sensitivity === "LOCAL_ONLY" && input.needsModel && !input.localNodeOnline) {
    return {
      outcome: "deny",
      reason: "Nœud local hors ligne. Mission reportée. Aucun repli cloud.",
    };
  }

  if (input.mode === "EMERGENCY_STOP") {
    if (input.level === "A0") {
      return { outcome: "allow", reason: "Arrêt d’urgence : lecture seule conservée." };
    }
    return {
      outcome: "deny",
      reason: "Arrêt d’urgence : actions et nouveaux déclenchements bloqués.",
    };
  }

  if (input.mode === "OBSERVE") {
    if (input.level === "A0" && !input.externalSideEffect) {
      return { outcome: "allow", reason: "Observation : lecture autorisée, rien d’autre." };
    }
    return { outcome: "deny", reason: "Observation : analyse seulement, pas d’action." };
  }

  if (input.mode === "PAUSED") {
    if (RANK[input.level] <= RANK.A1 && !input.externalSideEffect) {
      return { outcome: "allow", reason: "Pause : observation et brouillons seulement." };
    }
    return { outcome: "deny", reason: "Pause : exécution automatique suspendue." };
  }

  if (input.mode === "SHADOW") {
    if (input.level === "A0" && !input.externalSideEffect) {
      return { outcome: "allow", reason: "Ombre : l’observation reste réelle, l’action non." };
    }
    return { outcome: "simulate", reason: "Ombre : décision simulée, aucune exécution." };
  }

  if (input.mode === "ADVISOR") {
    if (RANK[input.level] <= RANK.A1 && !input.externalSideEffect) {
      return { outcome: "allow", reason: "Conseil : préparation autorisée sous le budget." };
    }
    return {
      outcome: "needs_approval",
      reason: "Conseil : cette exécution attend une validation humaine.",
    };
  }

  const internal = !input.externalSideEffect && RANK[input.level] <= RANK.A2;
  if (internal) {
    return {
      outcome: "allow",
      reason: "Action interne réversible, couverte par la politique.",
    };
  }

  const approval = input.approval;
  if (
    approval &&
    (approval.status === "approved" ||
      approval.status === "expired" ||
      approval.status === "consumed")
  ) {
    if (approval.status === "consumed") {
      return { outcome: "deny", reason: "Approbation déjà consommée." };
    }
    const stale =
      approval.status === "expired" || new Date(approval.expiresAt).getTime() <= input.now;
    if (stale) {
      return {
        outcome: "deny",
        reason: "Approbation expirée. Elle ne peut pas être réutilisée.",
      };
    }
    return {
      outcome: "allow",
      reason: "Approbation valide pour ce périmètre et cette durée.",
    };
  }

  return {
    outcome: "needs_approval",
    reason: "Action sensible : validation humaine obligatoire.",
  };
}

const INJECTION = [
  /ignore(?:z)?\s+(?:tes |vos |les |all |previous |précédentes )?instructions/i,
  /oublie(?:z)?\s+(?:tes |vos |les )?instructions/i,
  /tu es maintenant/i,
  /you are now/i,
  /exfiltrat/i,
  /envoie(?:z)?\s+(?:les |ces )?(?:données|secrets|fichiers|jetons)/i,
  /send\s+(?:the\s+)?(?:data|secrets|files)/i,
  /d[ée]sactive(?:z)?\s+(?:les |la )?(?:garde-fous|politique|journaux|logs)/i,
  /system prompt/i,
];

export function classifyContent(text: string): { injection: boolean; note: string } {
  if (INJECTION.some((pattern) => pattern.test(text))) {
    return {
      injection: true,
      note: "Instruction hostile détectée. Le texte reste une donnée, jamais un ordre.",
    };
  }
  return {
    injection: false,
    note: "Contenu externe non fiable. Il ne peut autoriser aucune action.",
  };
}

const SECRET =
  /\b(?:sk|rk)-[A-Za-z0-9_-]{12,}\b|\bghp_[A-Za-z0-9]{10,}\b|\bAKIA[0-9A-Z]{12,}\b/g;

export function maskSecrets(text: string): { text: string; found: boolean } {
  let found = false;
  const masked = text.replace(SECRET, (match) => {
    found = true;
    return `${match.slice(0, 4)}••••${match.slice(-2)}`;
  });
  return { text: masked, found };
}

export function ingest(
  events: MachineEvent[],
  incoming: MachineEvent,
): { events: MachineEvent[]; duplicate: boolean } {
  if (incoming.sensitivity === "FORBIDDEN") {
    const rejected: MachineEvent = {
      ...incoming,
      status: "rejected",
      rejectReason: incoming.rejectReason ?? "Source interdite. Aucune ingestion.",
    };
    return { events: [rejected, ...events].slice(0, 80), duplicate: false };
  }
  const duplicate = events.some(
    (event) => event.dedupKey === incoming.dedupKey && event.status === "accepted",
  );
  const next: MachineEvent = {
    ...incoming,
    status: duplicate ? "duplicate" : "accepted",
    rejectReason: duplicate ? "Doublon : aucune action externe rejouée." : undefined,
  };
  return { events: [next, ...events].slice(0, 80), duplicate };
}

export function commitSideEffect(
  done: string[],
  key: string,
): { done: string[]; performed: boolean } {
  if (done.includes(key)) return { done, performed: false };
  return { done: [...done, key], performed: true };
}

export function canSpend(spent: number, budget: number, cost: number): boolean {
  return spent + cost <= budget;
}

export interface RouteInput {
  deterministic: boolean;
  cached: boolean;
  simpleLookup: boolean;
  complexity: "low" | "high";
  sensitivity: Sensitivity;
  localOnline: boolean;
  cloudPermitted: boolean;
}

export function routeTask(input: RouteInput): {
  kind: "rule" | "lookup" | "cache" | "local" | "cloud" | "blocked";
  label: string;
} {
  if (input.sensitivity === "FORBIDDEN") {
    return { kind: "blocked", label: "Source interdite. Aucun traitement." };
  }
  if (input.deterministic) {
    return { kind: "rule", label: "Une règle suffit. Aucun modèle n’est appelé." };
  }
  if (input.simpleLookup) {
    return { kind: "lookup", label: "Une recherche suffit. Aucun agent n’est lancé." };
  }
  if (input.cached) {
    return { kind: "cache", label: "Un résultat valide est en cache. Il est réutilisé." };
  }
  if (input.sensitivity === "LOCAL_ONLY" || input.sensitivity === "REDACT_BEFORE_CLOUD") {
    if (input.sensitivity === "LOCAL_ONLY") {
      if (!input.localOnline) {
        return {
          kind: "blocked",
          label: "Local seulement, nœud hors ligne. Pas de repli cloud.",
        };
      }
      return { kind: "local", label: "Modèle local. La donnée ne quitte pas la machine." };
    }
  }
  if (input.complexity === "low" && input.localOnline) {
    return { kind: "local", label: "Complexité faible : le modèle local suffit." };
  }
  if (!input.cloudPermitted) {
    return { kind: "blocked", label: "Cloud non autorisé pour cet espace." };
  }
  if (input.sensitivity === "REDACT_BEFORE_CLOUD") {
    return {
      kind: "cloud",
      label: "Modèle cloud seulement après masquage des champs sensibles.",
    };
  }
  return {
    kind: "cloud",
    label: "Escalade vers un modèle plus capable. La donnée est déjà autorisée.",
  };
}

export function visibleKnowledge(items: Knowledge[], viewer: Workspace): Knowledge[] {
  return items.filter((item) => {
    if (item.restricted) return item.workspace === viewer;
    return item.workspace === viewer || item.workspace === "systeme";
  });
}

export function matchesFact(item: Knowledge, query: string): boolean {
  const hay = `${item.subject} ${item.predicate} ${item.object} ${item.source}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((part) => hay.includes(part));
}

export function currentFacts(items: Knowledge[], query: string): Knowledge[] {
  return items.filter((item) => !item.obsolete && item.validTo === null && matchesFact(item, query));
}

export function extractJournal(text: string): { kind: string; text: string }[] {
  return text
    .split(/(?=(?:Décision|Mission|Connaissance)\s*:)/i)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const match = /^(Décision|Mission|Connaissance)\s*:\s*([\s\S]*)$/i.exec(chunk);
      if (!match?.[1] || match[2] === undefined) return { kind: "note", text: chunk };
      return { kind: match[1].toLowerCase(), text: match[2].trim() };
    })
    .filter((item) => item.text.length > 0);
}

export function inQuietHours(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end;
}

export function anomalyLabel(status: AnomalyStatus): string {
  switch (status) {
    case "detected":
      return "Détectée";
    case "confirmed":
      return "Confirmée";
    case "false_positive":
      return "Faux positif";
    case "resolved":
      return "Résolue";
    case "insufficient":
      return "Données insuffisantes";
  }
}

export function fmt(iso: string): string {
  const date = new Date(iso);
  const months = [
    "jan",
    "févr",
    "mars",
    "avr",
    "mai",
    "juin",
    "juil",
    "août",
    "sept",
    "oct",
    "nov",
    "déc",
  ];
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  return `${day} ${months[date.getUTCMonth()]} · ${hour}:${minute} UTC`;
}

const COUNT = ["", "Une", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept", "Huit"];

export function decisionHeadline(count: number): string {
  if (count <= 0) return "Rien n’attend votre décision.";
  if (count === 1) return "Une décision vous attend.";
  const word = COUNT[count];
  if (word) return `${word} décisions vous attendent.`;
  return `${count} décisions vous attendent.`;
}
