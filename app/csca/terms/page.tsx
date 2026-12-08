import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaAllTerms } from "@/lib/csca/load";
import { CscaTermsClient } from "@/components/csca/csca-terms-client";
import "@/components/csca/csca.css";

export const metadata = {
  title: "CSCA нэр томьёоны толь — Бөөндөө Сурцгаая",
  description: "Математик, физик, химийн хятад нэр томьёог ханз, пиньинь, монголоор хайх.",
};

export default async function CscaTermsPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string; q?: string }>;
}) {
  const { draft, q } = await searchParams;
  const terms = await cscaAllTerms({ includeDraft: draft === "1" });
  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <div className="csca-wrap">
        <CscaTermsClient terms={terms} initialQuery={q ?? ""} />
      </div>
    </MobileAppShell>
  );
}
