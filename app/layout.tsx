import { SITE_URL } from "@/lib/site-url";
import type { Metadata, Viewport } from "next";
import { Geist_Mono, Noto_Sans_SC, Nunito } from "next/font/google";
import { LearnerLanguageGuard } from "@/components/learner-language-guard";
import { CapacitorBridge } from "@/components/mobile/capacitor-bridge";
import { AppProviders } from "@/components/providers/app-providers";
import { UiLocaleProvider } from "@/components/i18n/ui-locale-provider";
import { getServerUiLocale } from "@/lib/i18n/server-locale";
import { PwaServiceWorkerRegister } from "@/components/pwa-service-worker-register";
import "./dark-auto.css";
import "./globals.css";
import "./buunduu-theme.css";
import "./motion.css";
import "@/components/temee/temee-redesign.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

/**
 * Ханзны үндсэн фонт (--font-zh / --bs-zh).
 * Google нэг л variable файлыг жин бүрт өгдөг тул `variable` гэж авахад
 * татагдах woff2 өөрчлөгдөхгүй, харин @font-face CSS 404 → 101 мөр болж
 * (~270KB) хөнгөрнө. Latin хэсгийг preload хийхгүй — үндсэн текст Nunito.
 */
const notoSansSc = Noto_Sans_SC({
  variable: "--font-noto-sc",
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  preload: false,
});

/*
 * Noto Serif SC / Ma Shan Zheng (Тохиргоо → ханзны фонт сонголт) энд байхгүй:
 * components/theme/optional-hanzi-fonts.tsx — сурагч сонгосон үед л ачаална
 * (өмнө нь хуудас бүрт ~370KB @font-face CSS + 2 preload нэмж байсан).
 */

/** Код/ID харуулах газар л хэрэгтэй — preload хийхгүй. */
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const siteUrl = SITE_URL;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Бөөндөө Сурцгаая",
  title: {
    default: "Бөөндөө Сурцгаая — Хятад хэл сурах апп",
    template: "%s | Бөөндөө Сурцгаая",
  },
  description:
    "Богино бичлэг, subtitle, vocabulary, quiz ашиглан Хятад хэлийг өдөр бүр бага багаар сур.",
  keywords: [
    "Хятад хэл",
    "HSK",
    "subtitle",
    "vocabulary",
    "quiz",
    "Mongolian Chinese learning",
    "Бөөндөө Сурцгаая",
  ],
  authors: [{ name: "Buunduu Surtsgaay" }],
  manifest: "/app.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Тэмээ багш",
  },
  openGraph: {
    title: "Бөөндөө Сурцгаая — Монгол хүнд зориулсан хятад хэл сурах апп",
    description:
      "HSK 1–6 ном монгол тайлбартай, жинхэнэ шалгалт, кино бичлэг, ханзны дэвтэр, толь бичиг. Үнэгүй, татах юмгүй.",
    url: siteUrl,
    siteName: "Бөөндөө Сурцгаая",
    locale: "mn_MN",
    type: "website",
    images: [{ url: "/og/default.jpg", width: 1200, height: 630, alt: "Бөөндөө Сурцгаая — хятад хэл сурах апп" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Бөөндөө Сурцгаая — хятад хэл сурах апп",
    description:
      "HSK 1–6 ном монгол тайлбартай, жинхэнэ шалгалт, кино бичлэг, ханзны дэвтэр, толь бичиг. Үнэгүй.",
    images: ["/og/default.jpg"],
  },
  icons: {
    icon: [
      { url: "/icons/baldan-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icons/baldan-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      {
        url: "/icons/baldan-apple-touch.png",
        type: "image/png",
        sizes: "180x180",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#7C4DDB",
  /**
   * Chrome-ийн auto dark mode-оос хамгаална; жинхэнэ харанхуй горимыг
   * globals.css дэх html[data-theme="dark"]{color-scheme:dark} удирдана.
   */
  colorScheme: "only light",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

/**
 * Ачаалахад монгол текст анивчихгүй: cookie/localStorage-оор zh бол body-г
 * орчуулагч дуустал нуух (UiTranslator классыг арилгана; 3с-ийн хамгаалалттай).
 */
const PENDING_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|;\s*)buunduu-ui-locale=(zh|mn|ko)/);var l=m?m[1]:(localStorage.getItem('buunduu-ui-locale-v1')||'zh');if(l==='zh'||l==='ko'){document.documentElement.classList.add('ui-zh-pending');setTimeout(function(){document.documentElement.classList.remove('ui-zh-pending')},3000)}}catch(e){}})()`;

/**
 * Ханзны фонтын сонголт (Тохиргоо: Энгийн/Сурах бичиг/Самбар) — localStorage-оос
 * унших ба CSS-ийн зурагдахаас (flash) өмнө html дээр data-hanzi-font тавина.
 */
/**
 * Харагдах байдал (Гэрэлтэй/Харанхуй/Системийн) — lib/theme/theme-pref.
 * CSS зурагдахаас өмнө <html data-theme> тавина (flash гарахгүй).
 * Admin/багш/байгууллагын зам үргэлж light.
 */
const THEME_SCRIPT = `(function(){try{var p=location.pathname;var forced=/^\\/(admin|teachers?|teacher-dashboard|organization)(\\/|$)/.test(p);var t=localStorage.getItem('buunduu-theme-v1');var d=t==='dark'||((t!=='light')&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var th=forced||!d?'light':'dark';document.documentElement.setAttribute('data-theme',th);if(!forced){var a=localStorage.getItem('buunduu-accent-v1');if(a==='orange'||a==='pink'||a==='teal'||a==='blue')document.documentElement.setAttribute('data-accent',a)}if(th==='dark'){var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','#14111D')}}catch(e){}})()`;

const HANZI_FONT_SCRIPT = `(function(){try{var f=localStorage.getItem('buunduu-hanzi-font-v1');if(f==='serif'||f==='brush'){document.documentElement.setAttribute('data-hanzi-font',f)}}catch(e){}})()`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerUiLocale();
  return (
    <html
      lang={locale === "zh" ? "zh-CN" : locale === "ko" ? "ko" : "mn"}
      // Доорх скриптүүд зурагдахаас өмнө data-theme / ханзны фонтыг <html> дээр тавьдаг тул
      // сервер, клиентийн атрибут зориуд зөрнө — анхааруулгыг дарна.
      suppressHydrationWarning
      className={`${nunito.variable} ${notoSansSc.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PENDING_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: HANZI_FONT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <UiLocaleProvider locale={locale}>
          <AppProviders>
            <LearnerLanguageGuard />
            {children}
            <PwaServiceWorkerRegister />
            <CapacitorBridge />
          </AppProviders>
        </UiLocaleProvider>
      </body>
    </html>
  );
}
