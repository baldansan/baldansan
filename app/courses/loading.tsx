import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { PageLoadingSkeleton } from "@/components/page-loading-skeleton";

export default function CoursesLoading() {
  return (
    <MobileAppShell activeTab="books">
      <PageLoadingSkeleton rows={3} />
    </MobileAppShell>
  );
}
