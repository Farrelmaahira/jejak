import type { Kop, Perataan } from '@/interfaces/drafting'
import type { ContractSignatures } from '@/interfaces/db'
/* Dummy contract registry shapes for the design prototype. No API: data lives in data/ and in localStorage. */

export type MilestoneStatus = "done" | "current" | "pending";

export type ReportStatus = 0 | 1 | 2;

export interface Milestone {
  label: string;
  date: string;
  status: MilestoneStatus;
  note?: string;
}

export interface Report {
  id: string;
  category: string;
  clause: string;
  text: string;
  location?: string;
  date: string;
  status: ReportStatus;
  reporter: string;
  response?: string;
  photos?: number;
  /* Email of the signed-in reporter, used only to list "my reports" on the dashboard */
  owner?: string;
  /* Real name of the signed-in reporter. Only BPD and Inspektorat may see it; `reporter` is what everyone else sees. */
  reporterName?: string;
}

export interface Clause {
  title: string;
  text: string;
}

export interface Contract {
  code: string;
  /* backend contracts.id when the contract comes from the API (public registry); absent for seed and simulation contracts */
  apiId?: number;
  /* share of the contract value already paid (server progres.persenDibayar) */
  paidPercent?: number;
  type: string;
  title: string;
  village: string;
  first: string;
  second: string;
  value: number;
  valueNote?: string;
  duration: string;
  start: string;
  progress: number;
  clauses: Clause[];
  milestones: Milestone[];
  reports: Report[];
  fromSimulation?: boolean;
  /* Email of the account that published it from the simulation. Not part of the hashed text. */
  owner?: string;
  /* Fields the village chose not to show publicly (publications). Display only, never part of the hash. */
  hidden?: string[];
}

export interface SealedContract extends Contract {
  hash: string;
  /* signature slots of the sealed letter (public API); absent for seed and simulation contracts */
  signatures?: ContractSignatures;
  /* the village letterhead and body alignment from the public API; absent on older servers (the letter then uses the default kop) */
  kop?: Kop;
  align?: Perataan;
}

/* Plain-language summary of a contract for citizens */
export interface SummaryPoints {
  lead: string
  items: { title: string; desc: string }[]
}

/* Totals of one village on the public registry */
export interface VillageRecap {
  name: string
  total: number
  count: number
  sealed: number
  avgProgress: number
}
