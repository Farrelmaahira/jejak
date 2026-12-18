import type { ApiClause } from "@/interfaces/api";
import type { ClauseSource } from "@/interfaces/drafting";
import { getAuthToken } from "./reports";
import {
  DUMMY,
  dummyContractListData,
  dummyContractDetailData,
  dummyLifecycleData,
  dummyOptionsData,
  dummyCounterpartiesData,
  dummyMetricsData,
} from "./mock";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export interface ContractOptionItem {
  value: string;
  label: string;
  description?: string;
}

export interface ContractOptionsResponse {
  jenisKontrak: ContractOptionItem[];
  metodePemilihan: ContractOptionItem[];
  skemaPembayaran: ContractOptionItem[];
}

export interface CounterpartyResponse {
  id: number;
  userId?: number;
  nama: string;
  /* the account holder's name (users.nama), once the server sends it */
  namaKontak?: string;
  jenis: string;
  email?: string;
  npwp?: string;
  alamat?: string;
}

export interface WizardPreviewPayload {
  counterpartyId: number;
  jenis: string;
  judul: string;
  nilai: number;
  tenggat: string;
  skemaPembayaran: string;
  metodePemilihan: string;
  jawabanForm: Record<string, unknown>;
  drafTeksOverride?: string;
  /* the edited clauses: the server only checks them again and never drafts anew */
  clauses?: ApiClause[];
  /* "provider:model" from GET /ai/status, tried first; absent = the server chooses */
  model?: string;
}

export interface CreateContractPayload {
  counterpartyId: number;
  jenis: string;
  judul: string;
  nilai: number;
  tenggat: string;
  skemaPembayaran: string;
  metodePemilihan: string;
  jawabanForm: Record<string, unknown>;
  drafTeksOverride?: string;
  sumber: ClauseSource;
  clauses: ApiClause[];
}

export interface ContractDetailResponse {
  id: number;
  villageId?: number;
  villageName?: string;
  counterpartyId?: number;
  counterpartyNama?: string;
  jenis: string;
  judul: string;
  nilai: number;
  tenggat: string;
  skemaPembayaran?: string;
  metodePemilihan?: string;
  status: string;
  nomorVersi: number;
  teksKontrak?: string;
  jawabanForm?: Record<string, unknown>;
  integrityScore: number;
  sha256Hash: string;
  createdBy: number;
  createdAt: string;
}

export interface ContractListItem {
  id: string;
  contractNumber: string;
  villageId: string;
  villageName: string;
  title: string;
  category: string;
  vendorName: string;
  amount: number;
  status: string;
  sha256Hash: string;
  integrityScore: number;
  rating: number;
  volume: string;
  fiscalYear: number;
  clausesCount: number;
  mandatoryFulfilled: number;
  /* percent of the latest progress report, 0-100 (newer servers only) */
  progress?: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContractVersionItem {
  id: number;
  contractId: number;
  nomorVersi: number;
  jawabanForm?: Record<string, unknown>;
  isi: string;
  sumber: string;
  createdBy: number;
  createdAt: string;
}

export interface ContractReviewItem {
  id: number;
  versionId: number;
  partyId: number;
  clauseId?: number;
  komentar: string;
  status: string;
  waktu: string;
}

export interface SignatureItem {
  id: number;
  versionId: number;
  partyId: number;
  /* pertama = desa, kedua = penyedia */
  peranPihak?: "pertama" | "kedua";
  signerUserId: number;
  metode: string;
  referensi: string;
  waktu: string;
}

export interface DocumentSealItem {
  id: number;
  versionId: number;
  fileId: number;
  sha256: string;
  waktuSegel: string;
  segelSebelumnyaId?: number;
  chain?: string;
  txHash?: string;
}

export interface ContractLifecycleResponse {
  contract: ContractDetailResponse;
  currentVersion: ContractVersionItem;
  versions: ContractVersionItem[];
  reviews: ContractReviewItem[];
  signatures: SignatureItem[];
  seal?: DocumentSealItem;
  /* every status change, oldest first */
  statusHistory?: StatusChangeItem[] | null;
}

export interface StatusChangeItem {
  id: number;
  statusDari: string | null;
  statusKe: string;
  aktorUserId?: number | null;
  aktorNama: string;
  waktu: string;
}

export interface SignContractResponse {
  signature: SignatureItem;
  seal?: DocumentSealItem;
  isSealed: boolean;
  message: string;
}

export interface DashboardMetricsResponse {
  activeContractsCount: number;
  activeContractsChange: number;
  totalRealizationBudget: number;
  realizationChange: number;
  pendingReviewCount: number;
  pendingReviewChange: number;
  sealedContractsCount: number;
  sealedContractsChange: number;
  integrityIndex: number;
}

// -------------------------------------------------------------
// API Client Functions
// -------------------------------------------------------------

export async function fetchContractOptions(): Promise<ContractOptionsResponse | null> {
  if (DUMMY) return dummyOptionsData();
  try {
    const res = await fetch(`${API_BASE_URL}/contracts/options`, {
      headers: authHeaders(),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.warn("Failed to fetch contract options:", err);
  }
  return null;
}

export async function fetchCounterparties(
  jenis?: string,
  search: string = "",
): Promise<CounterpartyResponse[]> {
  if (DUMMY) return dummyCounterpartiesData();
  try {
    const params = new URLSearchParams();
    if (jenis) params.set("jenis", jenis);
    if (search) params.set("search", search);
    const qs = params.toString() ? `?${params.toString()}` : "";

    const res = await fetch(`${API_BASE_URL}/counterparties${qs}`, {
      headers: authHeaders(),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.warn("Failed to fetch counterparties:", err);
  }
  return [];
}

export async function createContractAPI(
  payload: CreateContractPayload,
): Promise<ContractDetailResponse | null> {
  if (DUMMY) return dummyContractDetailData(payload.counterpartyId);
  try {
    const res = await fetch(`${API_BASE_URL}/contracts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.error("Failed to create contract on API:", err);
  }
  return null;
}

export async function fetchContractsAPI(
  query: string = "",
): Promise<ContractListItem[]> {
  if (DUMMY) return dummyContractListData();
  try {
    const qs = query ? `?q=${encodeURIComponent(query)}` : "";
    const res = await fetch(`${API_BASE_URL}/contracts${qs}`, {
      headers: authHeaders(),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.warn("Failed to fetch contracts:", err);
  }
  return [];
}

export async function fetchContractDetailAPI(
  id: number | string,
): Promise<ContractDetailResponse | null> {
  if (DUMMY) return dummyContractDetailData(id);
  try {
    const res = await fetch(`${API_BASE_URL}/contracts/${id}`, {
      headers: authHeaders(),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.warn(`Failed to fetch contract ${id}:`, err);
  }
  return null;
}

export async function fetchContractLifecycleAPI(
  id: number | string,
): Promise<ContractLifecycleResponse | null> {
  if (DUMMY) return dummyLifecycleData(id);
  try {
    const res = await fetch(`${API_BASE_URL}/contracts/${id}/lifecycle`, {
      headers: authHeaders(),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.warn(`Failed to fetch lifecycle for contract ${id}:`, err);
  }
  return null;
}

export async function submitContractReviewAPI(
  id: number | string,
  payload: {
    clauseId?: number;
    komentar: string;
    status: "setuju" | "minta_revisi";
  },
): Promise<ContractReviewItem | null> {
  if (DUMMY)
    return {
      id: 1,
      versionId: 1,
      partyId: 1,
      komentar: payload.komentar,
      status: payload.status,
      waktu: "2026-11-10T16:45:00Z",
    };
  try {
    const res = await fetch(`${API_BASE_URL}/contracts/${id}/reviews`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.error(`Failed to submit review for contract ${id}:`, err);
  }
  return null;
}

export async function fetchDashboardMetricsAPI(): Promise<DashboardMetricsResponse | null> {
  if (DUMMY) return dummyMetricsData();
  try {
    const res = await fetch(`${API_BASE_URL}/dashboard/metrics`, {
      headers: authHeaders(),
    });
    if (res.ok) return await res.json();
  } catch (err) {
    console.warn("Failed to fetch dashboard metrics:", err);
  }
  return null;
}
