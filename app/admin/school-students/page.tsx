import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { SchoolStudentsAdmin } from "@/components/admin/school-students-admin";

export const metadata = {
  title: "Оюутны дугаар — Удирдлагын хэсэг",
};

export default function AdminSchoolStudentsPage() {
  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Оюутны дугаар (МУИС)"
        description="Сургуулиас өгсөн оюутны үнэмлэхийн дугааруудыг энд оруулна. Жагсаалтад байгаа дугаартай оюутан л апп дээр «МУИС-ийн оюутан» гэж баталгаажна."
      />
      <SchoolStudentsAdmin />
    </div>
  );
}
