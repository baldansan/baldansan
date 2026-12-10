import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { DeviceLimitAdmin } from "@/components/admin/device-limit-admin";

export const metadata = {
  title: "Төхөөрөмжийн хязгаар — Удирдлагын хэсэг",
};

export default function AdminDevicesPage() {
  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Төхөөрөмжийн хязгаар"
        description="Нэг бүртгэл = 1 утас + 1 компьютер. Нэг бүртгэлийг олон хүн дамжуулж ашиглахаас сэргийлнэ."
      />
      <DeviceLimitAdmin />
    </div>
  );
}
