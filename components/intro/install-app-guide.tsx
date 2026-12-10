"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { AndroidStepArt, IosStepArt } from "@/components/intro/install-step-art";
import { isNativeApp } from "@/lib/push/native-push-client";
import {
  detectPlatform,
  isInAppBrowser,
  isIosNonSafari,
  markInstalled,
  wasInstalled,
  type InstallPlatform,
} from "@/lib/pwa/install-state";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const HIDE_KEY = "buunduu-install-guide-hidden-v1";
const SNOOZE_KEY = "buunduu-install-guide-snooze-until-v1";
const SNOOZE_DAYS = 3;
const SITE = "surtsgaay.buunduu.mn";

/** Апп доторх хөтчөөс (Threads, Facebook, Instagram) жинхэнэ хөтөч рүү гаргах холбоос. */
function realBrowserHref(platform: InstallPlatform): string | null {
  if (platform === "android") {
    return `intent://${SITE}/suulgah#Intent;scheme=https;package=com.android.chrome;end`;
  }
  if (platform === "ios") return `x-safari-https://${SITE}/suulgah`;
  return null;
}

const BENEFITS: { ico: string; text: string }[] = [
  { ico: "⚡", text: "Нүүр дэлгэцээс нэг товшоод шууд орно. Хаяг бичих, хайх хэрэггүй." },
  { ico: "🔔", text: "Өдөр бүр «хичээлээ хий» гэж сануулна. Тасалдахгүй сурахад хамгийн их тусалдаг зүйл." },
  { ico: "📱", text: "Хөтчийн мөргүй, бүтэн дэлгэцээр жинхэнэ апп шиг ажиллана. Зай бараг эзлэхгүй, үнэгүй." },
];

type Step = { title: ReactNode; hint?: ReactNode };

const IOS_STEPS: Step[] = [
  {
    title: (
      <>
        Доод мөрөн дэх <b>Хуваалцах (Share)</b> товчийг дар
      </>
    ),
    hint: "Товч харагдахгүй бол ⋯ дээр дарахад Share гарч ирнэ.",
  },
  {
    title: (
      <>
        Доош гүйлгээд <b>Add to Home Screen</b> («Нүүр дэлгэцэд нэмэх»)-ийг сонго
      </>
    ),
  },
  {
    title: (
      <>
        Баруун дээд буланд <b>Add</b> («Нэмэх») дар
      </>
    ),
  },
];

const ANDROID_STEPS: Step[] = [
  {
    title: (
      <>
        Chrome-ийн баруун дээд буланд байгаа <b>⋮</b> (гурван цэг)-ийг дар
      </>
    ),
  },
  {
    title: (
      <>
        <b>Add to Home screen</b> («Нүүр дэлгэцэд нэмэх») эсвэл <b>Install app</b>-ийг сонго
      </>
    ),
  },
  {
    title: (
      <>
        Гарч ирсэн цонхон дээр <b>Install</b> («Суулгах») дар
      </>
    ),
  },
];

/**
 * «Утсандаа апп болгож суулгах» — нүүр хуудсанд. Төхөөрөмжийг таньж iPhone эсвэл
 * Android-ийн зурагтай 3 алхмыг үзүүлнэ. Аль хэдийн суулгасан (нүүр дэлгэцээс нээсэн
 * эсвэл өмнө нь суулгасан), store-ын апп, «Дахиж харуулахгүй» дарсан хүнд гарахгүй.
 */
export function InstallAppGuide({ variant = "card" }: { variant?: "card" | "page" }) {
  const isPage = variant === "page";
  const [platform, setPlatform] = useState<InstallPlatform | null>(null);
  const [detected, setDetected] = useState<InstallPlatform | null>(null);
  const [installed, setInstalled] = useState(false);
  const [open, setOpen] = useState(isPage);
  const [inApp, setInApp] = useState(false);
  const [wrongBrowser, setWrongBrowser] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    let hidden = false;
    try {
      hidden = window.localStorage.getItem(HIDE_KEY) === "1";
    } catch {
      hidden = false;
    }
    if (isNativeApp()) return;
    if (wasInstalled()) {
      setInstalled(true);
      return;
    }
    if (!isPage) {
      if (hidden) return;
      try {
        if (Number(window.localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now()) return;
      } catch {
        /* ignore */
      }
    }

    const p = detectPlatform();
    setPlatform(p);
    setDetected(p);
    setInApp(isInAppBrowser());
    setWrongBrowser(p === "ios" && isIosNonSafari());

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      markInstalled();
      setInstalled(true);
      setPlatform(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [isPage]);

  function later() {
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000));
    } catch {
      /* ignore */
    }
    setPlatform(null);
  }

  function hide() {
    try {
      window.localStorage.setItem(HIDE_KEY, "1");
    } catch {
      /* ignore */
    }
    setPlatform(null);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") {
      markInstalled();
      setInstalled(true);
      setPlatform(null);
    }
  }

  async function copyLink() {
    try {
      await window.navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (installed && isPage) {
    return (
      <section className="bs-inst bs-inst--page">
        <div className="bs-inst-panel bs-inst-okbox">
          <p className="bs-inst-done">✅ Энэ утсан дээр апп аль хэдийн суусан байна.</p>
          <p className="bs-inst-hint">Нүүр дэлгэц дээрх «Тэмээ багш» дүрсээр нээгээрэй.</p>
          <Link href="/home" className="bs-inst-btn bs-inst-btn--link">
            Хичээл рүүгээ орох →
          </Link>
        </div>
      </section>
    );
  }
  if (!platform) return null;
  // Компьютер дээр (нүүрний карт) зөвхөн хөтөч өөрөө суулгах боломж өгсөн үед л харуулна.
  if (platform === "desktop" && !deferred && !isPage) return null;

  const steps = platform === "ios" ? IOS_STEPS : ANDROID_STEPS;
  // Апп доторх хөтөч эсэх нь жинхэнэ төхөөрөмжөөр шийдэгдэнэ (табаар өөр утас сонгосон ч хамаагүй).
  const mustSwitchBrowser = platform === detected && (inApp || wrongBrowser);
  const browserName = platform === "ios" ? "Safari" : "Chrome";
  const openHref = inApp && detected && platform === detected ? realBrowserHref(detected) : null;

  function primary() {
    if (deferred) void install();
    else setOpen(true);
  }

  return (
    <section className={isPage ? "bs-inst bs-inst--page" : "bs-inst bs-inst--banner"}>
      {!isPage ? (
        <div className="bs-inst-top">
          <Image src="/temee/v3/wave.webp" alt="" width={72} height={72} className="bs-inst-mascot" />
          <div className="bs-inst-body">
            <span className="bs-inst-title">Утсандаа апп болгож суулгаарай</span>
            <span className="bs-inst-sub">
              Нэг товшоод ордог, өдөр бүр сануулдаг. Татах юмгүй, 1 минут, үнэгүй.
            </span>
            <span className="bs-inst-actions">
              <button type="button" className="bs-inst-go" onClick={primary}>
                {deferred ? "Одоо суулгах" : "Яаж суулгах вэ?"}
              </button>
              <button type="button" className="bs-inst-later" onClick={open ? () => setOpen(false) : later}>
                {open ? "Хаах" : "Дараа"}
              </button>
            </span>
          </div>
        </div>
      ) : null}
      {open ? (
        <div className="bs-inst-panel">
          {isPage ? (
            <div className="bs-inst-tabs" role="tablist" aria-label="Утасны төрөл">
              {(["ios", "android", "desktop"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={platform === p}
                  className={platform === p ? "bs-inst-tab bs-inst-tab--on" : "bs-inst-tab"}
                  onClick={() => setPlatform(p)}
                >
                  {p === "ios" ? "iPhone" : p === "android" ? "Android" : "Компьютер"}
                  {detected === p ? <em> · таных</em> : null}
                </button>
              ))}
            </div>
          ) : null}

          {deferred && platform === detected ? (
            <>
              <button type="button" className="bs-inst-btn" onClick={() => void install()}>
                Одоо суулгах
              </button>
              {platform === "android" ? (
                <p className="bs-inst-or">Товч ажиллахгүй бол доорх 3 алхмаар:</p>
              ) : null}
            </>
          ) : null}

          {platform === "desktop" && !deferred ? (
            <p className="bs-inst-step-text">
              Chrome эсвэл Edge хөтчөөр {SITE} хаягийг нээгээд, хаягийн мөрний баруун талд гарч ирэх
              «Суулгах» (дэлгэц дээр сум заасан) дүрсийг дарна. Гарч ирэхгүй бол хөтчийн ⋮ цэс →
              «Cast, save and share» → «Install page as app».
            </p>
          ) : null}

          {platform !== "desktop" ? (
            <>
              {!isPage ? (
                <p className="bs-inst-os">{platform === "ios" ? "iPhone дээр" : "Android дээр"}</p>
              ) : null}

              {mustSwitchBrowser ? (
                <div className="bs-inst-warn">
                  <p>
                    {inApp ? (
                      <>
                        Та одоо Threads, Facebook, Instagram зэрэг аппын дотор нээсэн байна. Эндээс суулгаж
                        болдоггүй. Эхлээд <b>{browserName}</b>-аар нээгээрэй.
                      </>
                    ) : (
                      <>
                        iPhone дээр зөвхөн <b>Safari</b>-аас суулгаж болно. Холбоосыг хуулаад Safari-д нээгээрэй.
                      </>
                    )}
                  </p>
                  <div className="bs-inst-warn-actions">
                    {openHref ? (
                      <a className="bs-inst-copy" href={openHref}>
                        {browserName}-аар нээх →
                      </a>
                    ) : null}
                    <button type="button" className="bs-inst-copy bs-inst-copy--ghost" onClick={() => void copyLink()}>
                      {copied ? "✓ Хуулагдлаа" : "Холбоос хуулах"}
                    </button>
                  </div>
                  {openHref ? (
                    <p className="bs-inst-hint">
                      Товч ажиллахгүй бол: баруун дээд буланд ⋯ дээр дараад «Open in {browserName}» /
                      «Хөтчөөр нээх»-ийг сонго.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <ol className="bs-inst-steps">
                {steps.map((s, i) => (
                  <li key={i}>
                    <div className="bs-inst-step-text">
                      <span className="bs-inst-num">{i + 1}</span>
                      <div>
                        <p>{s.title}</p>
                        {s.hint ? <p className="bs-inst-hint">{s.hint}</p> : null}
                      </div>
                    </div>
                    {platform === "ios" ? (
                      <IosStepArt step={(i + 1) as 1 | 2 | 3} />
                    ) : (
                      <AndroidStepArt step={(i + 1) as 1 | 2 | 3} />
                    )}
                  </li>
                ))}
              </ol>
              <p className="bs-inst-done">
                ✅ Нүүр дэлгэц дээр «Тэмээ багш» гарч ирнэ. Цаашид түүгээрээ нээгээрэй
                {platform === "ios" ? ". Эхний удаа дахин нэвтэрнэ." : "."}
              </p>
              <p className="bs-inst-hint">
                🔔 Апп болгож нээхэд «Өдөр бүр сануулах уу?» гэж асууна. «Тийм» гэвэл орой бүр сануулна.
              </p>
            </>
          ) : null}

          {!isPage ? (
            <>
              <Link href="/suulgah" className="bs-inst-more">
                Яагаад суулгах хэрэгтэй вэ? Дэлгэрэнгүй заавар →
              </Link>
              <button type="button" className="bs-inst-hide" onClick={hide}>
                Дахиж харуулахгүй
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** /suulgah хуудсанд: суулгавал юу өөр болох вэ. */
export function InstallBenefits() {
  return (
    <ul className="bs-inst-benefits">
      {BENEFITS.map((b) => (
        <li key={b.ico}>
          <span aria-hidden>{b.ico}</span>
          <p>{b.text}</p>
        </li>
      ))}
    </ul>
  );
}
