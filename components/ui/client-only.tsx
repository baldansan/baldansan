"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const subscribe = () => () => {};

/**
 * Хүүхдүүдээ зөвхөн хөтөч (утас) дээр зурна — сервер дээр `fallback`-ийг л гаргана.
 * Санамсаргүй холилт (Math.random) агуулсан тоглоомыг сервер, утас хоёр өөр өөрөөр
 * зурснаас гардаг далд алдаанаас (React #418) сэргийлнэ.
 */
export function ClientOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  return <>{isClient ? children : fallback}</>;
}
