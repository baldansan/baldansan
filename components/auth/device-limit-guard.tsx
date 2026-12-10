"use client";

import { useEffect, useRef, useState } from "react";
import { isKidEmail } from "@/lib/kids/types";
import { supabase } from "@/lib/supabase/client";

/**
 * НЭГ БҮРТГЭЛ = 1 УТАС + 1 КОМПЬЮТЕР (130-р migration).
 *
 * Апп нээгдэх бүрд, дараа нь 10 минут тутам төхөөрөмжөө серверт мэдэгдэнэ. Ижил төрлийн
 * өөр төхөөрөмжөөс шинээр нэвтэрсэн бол сервер 'revoked' гэж хариулж, энэ төхөөрөмж
 * ЗӨВХӨН ӨӨРӨӨ гарна (scope: "local" — шинэ төхөөрөмжийн нэвтрэлтэд хүрэхгүй).
 *
 * Хязгаарыг админ /admin/devices дээрээс асаана; унтраалттай үед сервер 'off' гэж
 * хариулж энд юу ч болохгүй. 130 ажиллаагүй бол дуудлага алдаа өгч, чимээгүй алгасна.
 */

const DEVICE_KEY = "buunduu-device-id";
const BEAT_MS = 10 * 60_000;
const MIN_GAP_MS = 60_000;

function deviceKind(): "phone" | "computer" {
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua)) return "phone";
  // iPadOS нь өөрийгөө Mac гэж танилцуулдаг — хүрэлттэй бол таблет.
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return "phone";
  return "computer";
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  const os = /iPhone/i.test(ua)
    ? "iPhone"
    : /iPad/i.test(ua)
      ? "iPad"
      : /Android/i.test(ua)
        ? "Android"
        : /Windows/i.test(ua)
          ? "Windows"
          : /Macintosh/i.test(ua)
            ? "Mac"
            : "Бусад";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Safari\//.test(ua)
        ? "Safari"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : "";
  return browser ? `${os} · ${browser}` : os;
}

function readDeviceId(): string | null {
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return null; // хувийн горим гэх мэт — хязгаарлахгүй
  }
}

export function DeviceLimitGuard() {
  const [kicked, setKicked] = useState(false);
  const lastBeat = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let alive = true;

    const beat = async (force = false) => {
      if (!alive || busy.current) return;
      const now = Date.now();
      if (!force && now - lastBeat.current < MIN_GAP_MS) return;
      busy.current = true;
      try {
        const { data } = await client.auth.getSession();
        const user = data.session?.user;
        if (!user || isKidEmail(user.email)) return;
        const deviceId = readDeviceId();
        if (!deviceId) return;
        lastBeat.current = now;
        const res = await client.rpc("device_heartbeat", {
          p_device_id: deviceId,
          p_kind: deviceKind(),
          p_label: deviceLabel(),
        });
        if (res.error || res.data !== "revoked" || !alive) return;
        // Энэ төхөөрөмж гаргагдсан: дараагийн нэвтрэлт шинэ төхөөрөмж болж бүртгэгдэхийн
        // тулд id-г арилгаад, зөвхөн энэ төхөөрөмж дээр гарна.
        try {
          window.localStorage.removeItem(DEVICE_KEY);
        } catch {
          /* хадгалалт хаалттай */
        }
        await client.auth.signOut({ scope: "local" });
        if (alive) setKicked(true);
      } catch {
        /* сүлжээний алдаа — дараагийн удаа */
      } finally {
        busy.current = false;
      }
    };

    void beat(true);
    const timer = window.setInterval(() => void beat(), BEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void beat();
    };
    document.addEventListener("visibilitychange", onVisible);
    const { data: sub } = client.auth.onAuthStateChange((event) => {
      // Callback дотроос шууд Supabase дуудвал түгжээнд гацдаг тул дараагийн мөчлөгт.
      if (event === "SIGNED_IN") window.setTimeout(() => void beat(true), 0);
    });
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      sub.subscription.unsubscribe();
    };
  }, []);

  if (!kicked) return null;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="device-kicked-title"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
        <p className="text-4xl" aria-hidden>
          📱
        </p>
        <h2 id="device-kicked-title" className="mt-2 text-lg font-bold text-slate-900">
          Өөр төхөөрөмжөөс нэвтэрсэн байна
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Таны бүртгэлээр өөр төхөөрөмж дээр нэвтэрсэн тул энд гарлаа. Нэг бүртгэлийг 1 утас,
          1 компьютер дээр ашиглана. Таны ахиц, оноо бүгд хэвээр.
        </p>
        <a
          href="/login"
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-emerald-500 px-5 text-sm font-bold text-white"
        >
          Энэ төхөөрөмж дээр дахин нэвтрэх
        </a>
        <p className="mt-3 text-xs leading-5 text-slate-500">
          Та биш бол нууц үгээ солиорой — хэн нэгэн таны бүртгэлийг ашиглаж байж магадгүй.
        </p>
      </div>
    </div>
  );
}
