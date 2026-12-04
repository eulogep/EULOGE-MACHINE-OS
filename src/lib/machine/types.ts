export const VUES = [
  "apercu",
  "flux",
  "memoire",
  "intelligence",
  "missions",
  "validations",
  "securite",
  "projets",
  "etudes",
  "couts",
  "reglages",
  "preuves",
] as const;

export type Vue = (typeof VUES)[number];

export function isVue(value: unknown): value is Vue {
  return typeof value === "string" && (VUES as readonly string[]).includes(value);
}

export const VUE_LABEL: Record<Vue, string> = {
  apercu: "Aperçu",
  flux: "Flux",
  memoire: "Mémoire",
  intelligence: "Intelligence",
  missions: "Missions",
  validations: "Validations",
  securite: "Sécurité",
  projets: "Projets",
  etudes: "Études",
  couts: "Coûts",
  reglages: "Réglages",
  preuves: "Preuves",
};

export type Mode =
  | "OBSERVE"
  | "SHADOW"
  | "ADVISOR"
  | "BALANCED"
  | "PAUSED"
  | "EMERGENCY_STOP";

export const MODE_LABEL: Record<Mode, string> = {
  OBSERVE: "Observation",
  SHADOW: "Ombre",
  ADVISOR: "Conseil",
  BALANCED: "Équilibré",
  PAUSED: "Pause",
  EMERGENCY_STOP: "Arrêt",
};

export const MODES: Mode[] = [
  "OBSERVE",
  "SHADOW",
  "ADVISOR",
  "BALANCED",
  "PAUSED",
  "EMERGENCY_STOP",
];

export type Autonomy = "A0" | "A1" | "A2" | "A3" | "A4" | "A5";

export type Sensitivity =
  | "LOCAL_ONLY"
  | "CLOUD_ALLOWED"
  | "REDACT_BEFORE_CLOUD"
  | "FORBIDDEN";

export const SENSITIVITY_LABEL: Record<Sensitivity, string> = {
  LOCAL_ONLY: "Local seulement",
  CLOUD_ALLOWED: "Cloud autorisé",
  REDACT_BEFORE_CLOUD: "Masquer avant cloud",
  FORBIDDEN: "Interdit",
};

export type Workspace =
  | "personnel"
  | "professionnel"
  | "universitaire"
  | "entrepreneurial"
  | "systeme";

export const WORKSPACES: Workspace[] = [
  "personnel",
  "professionnel",
  "universitaire",
  "entrepreneurial",
  "systeme",
];

export const WORKSPACE_LABEL: Record<Workspace, string> = {
  personnel: "Personnel",
  professionnel: "Professionnel",
  universitaire: "Universitaire",
  entrepreneurial: "Entrepreneurial",
  systeme: "Système",
};

export type AgentRole =
  | "Sentinel"
  | "Archivist"
  | "Oracle"
  | "Guardian"
  | "Engineer"
  | "Scholar"
  | "Treasurer"
  | "Coordinator"
  | "Messenger"
  | "Auditor";

export type MissionStatus =
  | "DETECTED"
  | "ANALYZED"
  | "PROPOSED"
  | "POLICY_CHECKED"
  | "APPROVED"
  | "REJECTED"
  | "EXECUTING"
  | "VERIFIED"
  | "COMPLETED"
  | "FAILED"
  | "SUSPENDED"
  | "LEARNED";

export interface MachineEvent {
  id: string;
  type: string;
  source: string;
  summary: string;
  occurredAt: string;
  receivedAt: string;
  sensitivity: Sensitivity;
  correlationId: string;
  causationId?: string;
  dedupKey: string;
  provenance: string;
  confidence?: number;
  status: "accepted" | "duplicate" | "rejected";
  workspace: Workspace;
  rejectReason?: string;
}

export interface Knowledge {
  id: string;
  subject: string;
  predicate: string;
  object: string;
  validFrom: string;
  validTo: string | null;
  obsolete: boolean;
  uncertain: boolean;
  confidence: number;
  source: string;
  workspace: Workspace;
  restricted: boolean;
}

export interface Relation {
  id: string;
  from: string;
  to: string;
  kind: string;
}

export interface MissionStep {
  id: string;
  label: string;
  state: "pending" | "done" | "skipped";
}

export interface Mission {
  id: string;
  title: string;
  objective: string;
  role: AgentRole;
  status: MissionStatus;
  risk: Autonomy;
  external: boolean;
  sensitivity: Sensitivity;
  needsModel: boolean;
  budgetTokens: number;
  spentTokens: number;
  stepCost: number;
  maxSteps: number;
  steps: MissionStep[];
  tools: string[];
  createdAt: string;
  result?: string;
  rollback: string;
  workspace: Workspace;
  sideEffectKey?: string;
}

export type ApprovalStatus = "pending" | "approved" | "rejected" | "expired" | "consumed";

export interface Approval {
  id: string;
  action: string;
  scope: string;
  risk: Autonomy;
  reason: string;
  effects: string;
  budget: string;
  requestedAt: string;
  expiresAt: string;
  status: ApprovalStatus;
  missionId?: string;
}

export type AnomalyStatus =
  | "detected"
  | "confirmed"
  | "false_positive"
  | "resolved"
  | "insufficient";

export interface Anomaly {
  id: string;
  title: string;
  level: 1 | 2 | 3 | 4 | 5;
  status: AnomalyStatus;
  evidence: string;
  shadow: boolean;
  recommendation: string;
  at: string;
}

export interface Notice {
  id: string;
  title: string;
  why: string;
  source: string;
  urgency: "basse" | "normale" | "haute";
  action: string;
  inaction: string;
  createdAt: string;
  status: "open" | "held" | "snoozed" | "dismissed";
}

export interface Audit {
  id: string;
  at: string;
  actor: string;
  decision: string;
  justification: string;
  correlationId?: string;
}

export interface Prediction {
  id: string;
  hypothesis: string;
  sources: string;
  horizon: string;
  method: string;
  factors: string;
  alternatives: string;
  confidence: number;
  impact: string;
  action: string;
  expires: string;
  reevaluate: string;
}

export interface Project {
  id: string;
  name: string;
  state: string;
  activity: string;
  deploy: string;
  risk: string;
  next: string;
  debt: string;
  tests: string;
  cost: string;
  progress: number;
}

export interface ReviewCard {
  id: string;
  prompt: string;
  answer: string;
  box: number;
  due: string;
}

export interface UsagePoint {
  day: string;
  tokens: number;
  costEur: number;
  cacheHits: number;
}

export interface SourceAuth {
  id: string;
  name: string;
  enabled: boolean;
  sensitivity: Sensitivity;
  note: string;
}

export interface Skill {
  id: string;
  name: string;
  domain: string;
  risk: Autonomy;
  status: "actif" | "audit" | "inactif";
  summary: string;
}

export interface PolicyInput {
  mode: Mode;
  level: Autonomy;
  externalSideEffect: boolean;
  sensitivity: Sensitivity;
  localNodeOnline: boolean;
  requiresCloud: boolean;
  needsModel: boolean;
  untrustedInstruction: boolean;
  approval?: { status: ApprovalStatus; expiresAt: string } | null;
  now: number;
}

export interface PolicyDecision {
  outcome: "allow" | "simulate" | "needs_approval" | "deny";
  reason: string;
}

export interface World {
  mode: Mode;
  localOnline: boolean;
  cloudPermitted: boolean;
  events: MachineEvent[];
  knowledge: Knowledge[];
  missions: Mission[];
  approvals: Approval[];
  anomalies: Anomaly[];
  notifications: Notice[];
  audits: Audit[];
  sideEffects: string[];
  dailyTokensSpent: number;
  dailyTokenBudget: number;
}

export interface MachineData extends World {
  workspace: Workspace;
  quietStart: number;
  quietEnd: number;
  relations: Relation[];
  predictions: Prediction[];
  projects: Project[];
  reviews: ReviewCard[];
  usage: UsagePoint[];
  sources: SourceAuth[];
  skills: Skill[];
  pulseCount: number;
  lab: LabHit[];
  notice: { tone: "ok" | "warn" | "stop"; text: string } | null;
}

export interface LabHit {
  id: string;
  title: string;
  ok: boolean;
  detail: string;
  at: string;
}

export const AGENTS: { role: AgentRole; duty: string }[] = [
  { role: "Sentinel", duty: "Repère les signaux dans les sources déjà autorisées." },
  { role: "Archivist", duty: "Range la mémoire, sans effacer l’historique." },
  { role: "Oracle", duty: "Formule des hypothèses et dit ce qu’il ignore." },
  { role: "Guardian", duty: "Prépare une réponse de sécurité. N’agit pas seul." },
  { role: "Engineer", duty: "Lit les échecs logiciels et propose un correctif isolé." },
  { role: "Scholar", duty: "Suit les révisions. Ne réécrit pas un emploi du temps partagé." },
  { role: "Treasurer", duty: "Surveille les plafonds. Ne paie jamais." },
  { role: "Coordinator", duty: "Ordonne les missions et leurs dépendances." },
  { role: "Messenger", duty: "Rédige. N’envoie rien à un tiers sans accord." },
  { role: "Auditor", duty: "Relit les coûts, les erreurs et les autres rôles." },
];
