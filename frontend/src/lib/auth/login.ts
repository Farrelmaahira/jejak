import { MAX_ATTEMPTS, LOCK_MINUTES } from "@/data/auth";
import type {
  LoginResult,
  RoleKey,
  StoredUser,
  UserRole,
} from "@/interfaces/auth";
import { setAuthToken } from "@/lib/api/reports";
import { DUMMY } from "@/lib/api/mock";
import { ownCounterpartyId } from "@/lib/auth/own-counterparty-id";
import { findUser } from "./find-user";
import { ensureSeedUsers, users } from "./users-store";
import { isEmail } from "./is-email";
import { passwordMatches } from "./password-matches";
import { startSession } from "./start-session";
import { updateUser } from "./update-user";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

const roleMap: Record<string, RoleKey> = {
  kades: "perangkat_desa",
  perangkat_desa: "perangkat_desa",
  penyedia: "pihak_kedua",
  pihak_kedua: "pihak_kedua",
  bpd: "bpd",
  inspektorat: "inspektorat",
  warga: "warga",
  admin_daerah: "admin_daerah",
};

const titleMap: Record<RoleKey, string> = {
  perangkat_desa: "Kepala Desa",
  pihak_kedua: "Penyedia",
  bpd: "BPD",
  inspektorat: "Auditor Inspektorat",
  warga: "Pelapor",
  admin_daerah: "Admin Daerah",
};

export async function login(
  emailInput: string,
  password: string,
): Promise<LoginResult> {
  if (!isEmail(emailInput))
    return {
      ok: false,
      field: "email",
      error: "Format email belum benar, contoh: nama@desa.id",
    };
  if (!password)
    return { ok: false, field: "password", error: "Masukkan kata sandi." };

  // 1. Coba autentikasi ke Backend API (Database PostgreSQL)
  if (!DUMMY) {
    try {
    const apiRes = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: emailInput, password }),
    });

    if (apiRes.ok) {
      return acceptSession(await apiRes.json(), emailInput);
    }

    if (apiRes.status === 401) {
      return {
        ok: false,
        field: "password",
        error: "Email atau kata sandi salah.",
      };
    }
    if (apiRes.status === 403) {
      const errData = await apiRes.json().catch(() => ({}));
      return {
        ok: false,
        error: errData.error || "Akun ini belum aktif atau sedang dikunci. Hubungi admin daerah.",
      };
    }
    // Any other answer (429 rate limit, 5xx, ...) means the server is reachable but refused: showing its message beats a local sign-in without a token.
    const other = await apiRes.json().catch(() => ({}));
    return {
      ok: false,
      error:
        apiRes.status === 429
          ? other.error || "Terlalu banyak percobaan masuk. Tunggu sebentar lalu coba lagi."
          : other.error || "Server JEJAK sedang bermasalah. Coba lagi sebentar lagi.",
    };
  } catch {
    // no local sign-in when the server cannot be reached: the dashboard only works with the server's data
    return { ok: false, error: "Server JEJAK tidak dapat dihubungi. Periksa koneksi internet lalu coba lagi." };
  }
  }

  // 2. Offline demo only (NEXT_PUBLIC_DUMMY=1): the seed accounts on this device
  ensureSeedUsers();
  const u = findUser(emailInput);
  if (!u)
    return {
      ok: false,
      field: "email",
      error:
        "Email belum terdaftar. Pihak kedua bisa mendaftar sendiri; akun desa, BPD, dan Inspektorat dibuat lewat undangan.",
    };

  if (u.status === "dikunci") {
    if (u.lockedUntil && u.lockedUntil > Date.now()) {
      const mins = Math.ceil((u.lockedUntil - Date.now()) / 60000);
      return {
        ok: false,
        code: "locked",
        error: `Akun dikunci sementara setelah ${MAX_ATTEMPTS} kali salah kata sandi. Coba lagi dalam ${mins} menit, atau atur ulang kata sandi.`,
      };
    }
    updateUser(u.id, {
      status: "aktif",
      failedAttempts: 0,
      lockedUntil: undefined,
    });
  }

  if (!(await passwordMatches(u, password))) {
    const attempts = (findUser(u.email)?.failedAttempts ?? 0) + 1;
    if (attempts >= MAX_ATTEMPTS) {
      updateUser(u.id, {
        status: "dikunci",
        failedAttempts: attempts,
        lockedUntil: Date.now() + LOCK_MINUTES * 60000,
      });
      return {
        ok: false,
        code: "locked",
        error: `Akun dikunci ${LOCK_MINUTES} menit karena ${MAX_ATTEMPTS} kali salah kata sandi. Atur ulang kata sandi untuk membuka sekarang.`,
      };
    }
    updateUser(u.id, { failedAttempts: attempts });
    return {
      ok: false,
      field: "password",
      remaining: MAX_ATTEMPTS - attempts,
      error: `Kata sandi salah. Sisa ${MAX_ATTEMPTS - attempts} percobaan sebelum akun dikunci sementara.`,
    };
  }


  updateUser(u.id, { failedAttempts: 0 });
  if (u.roles.length === 1) startSession(u, u.roles[0]);
  return { ok: true, userId: u.id, name: u.name, roles: u.roles };
}

/* A session answer of POST /auth/login or /auth/register: keeps the token, builds one role per server region, and starts the
   session when there is only one role (else the person picks one, see LoginRoleStep). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function acceptSession(data: any, emailInput: string): Promise<LoginResult> {
  if (data.token) {
    setAuthToken(data.token);
  }

  const roleKey: RoleKey = roleMap[data.role] || "warga";
  const villageIdMap: Record<string, string> = {
    "1": "sukamaju",
    "2": "cibodas",
    "3": "mekarsari",
  };
  const rawVillageId = data.villageId ? String(data.villageId) : "sukamaju";
  const normalizedVillageId = villageIdMap[rawVillageId] || rawVillageId;

  // a second party works as its own business; the server's contract list is scoped to it, so the local scope needs the same id
  const counterpartyId = roleKey === "pihak_kedua" ? await ownCounterpartyId() : undefined;
  const userRole: UserRole = {
    id: `r-${data.userId}`,
    role: roleKey,
    title: titleMap[roleKey] || "Pengguna",
    villageId: normalizedVillageId,
    ...(counterpartyId ? { counterpartyId } : {}),
  };
  // one role per server region (user_roles.region_id), so an auditor with two regions picks one after login
  const regions: { id: number; nama: string }[] = Array.isArray(data.regions) ? data.regions : [];
  const roles: UserRole[] = regions.length
    ? regions.map((g) => ({ ...userRole, id: `r-${data.userId}-${g.id}`, regionId: String(g.id), regionName: g.nama }))
    : [userRole];

  const storedUser: StoredUser = {
    id: `u-${data.userId}`,
    name: data.nama || emailInput,
    email: data.email || emailInput,
    passwordHash: "seed",
    status:
      data.status === "aktif" ||
      data.status === "menunggu_verifikasi" ||
      data.status === "dikunci"
        ? data.status
        : "aktif",
    failedAttempts: 0,
    createdAt: new Date().toISOString(),
    roles,
  };

  // Simpan / update di users store agar sinkron dengan state frontend
  users.set((all) => {
    const idx = all.findIndex(
      (x) => x.email.toLowerCase() === storedUser.email.toLowerCase(),
    );
    if (idx >= 0) {
      const updated = [...all];
      updated[idx] = { ...updated[idx], ...storedUser };
      return updated;
    }
    return [...all, storedUser];
  });

  if (roles.length === 1) startSession(storedUser, roles[0]);
  return {
    ok: true,
    userId: storedUser.id,
    name: storedUser.name,
    roles: storedUser.roles,
  };
}
