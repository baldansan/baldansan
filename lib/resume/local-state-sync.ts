/**
 * «Хаана зогссон»-оо төхөөрөмж хооронд дамжуулна (утас ↔ компьютер).
 *
 * Апп байрлалаа localStorage-д хадгалдаг (хичээл доторх алхам, бүтэн шалгалт).
 * Энд тэр түлхүүрүүдийн хуулбарыг `user_local_state` хүснэгтэд (133) цөөн давтамжтай
 * илгээж, апп нээгдэхэд серверийн ШИНЭ хувилбарыг буцааж татна.
 *
 * - Нэвтрээгүй бол юу ч хийхгүй. 133 ажиллаагүй бол чимээгүй унтарна.
 * - Аль нь шинэ вэ гэдгийг утга доторх `updatedAt` (төхөөрөмжийн цаг)-аар шийднэ.
 * - value = null → «устгасан» тэмдэг (жнь шалгалтаа дуусгасан) — нөгөө төхөөрөмжид ч арилна.
 */
import { hasSupabaseConfig, supabase } from "@/lib/supabase/client";

export const SYNCED_PREFIXES = ["bs:progress:", "bs:mock-exam:"] as const;

/** Шалгалт секунд тутам хадгалдаг тул сервер рүү ховор илгээнэ. */
const FLUSH_MS_DEFAULT = 6_000;
const FLUSH_MS_EXAM = 20_000;
const PULL_DAYS = 45;
const PULL_LIMIT = 400;

type Pending = { value: string | null; at: string };

const pending = new Map<string, Pending>();
let timer: ReturnType<typeof setTimeout> | null = null;
let timerDueAt = 0;
let disabled = false;

function isSynced(key: string): boolean {
  return SYNCED_PREFIXES.some((p) => key.startsWith(p));
}

/** Утга доторх updatedAt (ms). Уншигдахгүй бол 0. */
export function embeddedUpdatedAt(raw: string | null): number {
  if (!raw) return 0;
  try {
    const at = (JSON.parse(raw) as { updatedAt?: unknown }).updatedAt;
    const ms = typeof at === "string" ? Date.parse(at) : NaN;
    return Number.isFinite(ms) ? ms : 0;
  } catch {
    return 0;
  }
}

async function currentUserId(): Promise<string | null> {
  if (!supabase || !hasSupabaseConfig) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

function isMissingTable(error: { code?: string; message?: string }): boolean {
  return /42P01|PGRST205|does not exist|schema cache|Could not find/i.test(
    `${error.code ?? ""} ${error.message ?? ""}`
  );
}

export async function flushLocalState(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (disabled || pending.size === 0 || !supabase) return;
  const userId = await currentUserId();
  if (!userId) {
    pending.clear();
    return;
  }
  const rows = [...pending.entries()].map(([key, p]) => ({
    user_id: userId,
    key,
    value: p.value,
    client_updated_at: p.at,
    updated_at: new Date().toISOString(),
  }));
  pending.clear();
  const { error } = await supabase.from("user_local_state").upsert(rows, { onConflict: "user_id,key" });
  if (error && isMissingTable(error)) disabled = true;
}

/** localStorage-д бичсэн/устгасны дараа дуудна. value = null → устгасан. */
export function mirrorLocalState(key: string, value: string | null): void {
  if (disabled || typeof window === "undefined" || !isSynced(key)) return;
  const at = value ? new Date(embeddedUpdatedAt(value) || Date.now()).toISOString() : new Date().toISOString();
  pending.set(key, { value, at });
  const wait = key.startsWith("bs:mock-exam:") && value !== null ? FLUSH_MS_EXAM : FLUSH_MS_DEFAULT;
  const due = Date.now() + wait;
  // Аль хэдийн эрт товлосон илгээлт байвал хойшлуулахгүй (секунд тутмын хадгалалт «өлсгөхгүй»).
  if (timer && timerDueAt <= due) return;
  if (timer) clearTimeout(timer);
  timerDueAt = due;
  timer = setTimeout(() => {
    timer = null;
    void flushLocalState();
  }, wait);
}

/**
 * Серверээс шинэ хувилбаруудыг татаж localStorage-д тавина.
 * Буцаах: шинэчлэгдсэн түлхүүрийн тоо.
 */
export async function pullLocalState(): Promise<number> {
  if (disabled || typeof window === "undefined" || !supabase) return 0;
  const userId = await currentUserId();
  if (!userId) return 0;
  const since = new Date(Date.now() - PULL_DAYS * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("user_local_state")
    .select("key, value, client_updated_at")
    .eq("user_id", userId)
    .gte("updated_at", since)
    .order("updated_at", { ascending: false })
    .limit(PULL_LIMIT);
  if (error) {
    if (isMissingTable(error)) disabled = true;
    return 0;
  }
  let changed = 0;
  for (const row of (data ?? []) as { key: string; value: string | null; client_updated_at: string }[]) {
    if (!isSynced(row.key) || pending.has(row.key)) continue;
    const serverAt = Date.parse(row.client_updated_at);
    if (!Number.isFinite(serverAt)) continue;
    try {
      const local = window.localStorage.getItem(row.key);
      if (serverAt <= embeddedUpdatedAt(local)) continue;
      if (row.value === null) {
        if (local !== null) {
          window.localStorage.removeItem(row.key);
          changed += 1;
        }
      } else if (row.value !== local) {
        window.localStorage.setItem(row.key, row.value);
        changed += 1;
      }
    } catch {
      /* quota / private mode */
    }
  }
  return changed;
}
