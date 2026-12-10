"use client";

import { useEffect } from "react";
import { flushLocalState, pullLocalState } from "@/lib/resume/local-state-sync";
import { supabase } from "@/lib/supabase/client";

/**
 * Апп нээгдэхэд (мөн нэвтрэхэд, таб руу буцаж ирэхэд) өөр төхөөрөмж дээр зогссон
 * байрлалыг татна; таб нуугдахад хүлээгдэж буй хадгалалтыг илгээнэ. Харагдах зүйлгүй.
 */
export function LocalStateSync() {
  useEffect(() => {
    void pullLocalState();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void flushLocalState();
      else void pullLocalState();
    };
    const onPageHide = () => void flushLocalState();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    const sub = supabase?.auth.onAuthStateChange((event) => {
      // Supabase-ийн callback дотроос шууд хүсэлт явуулбал түгжигддэг тул хойшлуулна.
      if (event === "SIGNED_IN") setTimeout(() => void pullLocalState(), 0);
    });
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  return null;
}
