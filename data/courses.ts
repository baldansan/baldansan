import type { Course } from "@/types/course";

/** Static catalog placeholders; live HSK/Korean courses come from Supabase. */
export const courses: Course[] = [
  {
    id: "helzui-suuri",
    title: "Хэлзүйн суурь",
    level: "Заавал сурах",
    description:
      "Хятад өгүүлбэрийн бүтцийг алгоритмаар задлах — аудиогүй статик курс.",
    lessons: 2,
    vocabulary: 0,
    status: "available",
    href: "/courses/helzui-suuri",
  },
  {
    id: "csca",
    title: "CSCA бэлтгэл",
    level: "Хятадад элсэх шалгалт",
    description:
      "Математик, физик, хими, 理科/文科中文 — Тэмээ багшийн хичээл, 26 удаагийн жинхэнэ шалгалтын сан, цагтай шалгалт.",
    lessons: 26,
    vocabulary: 0,
    status: "available",
    href: "/csca",
    coverUrl: "/covers/csca.jpg",
  },
  {
    id: "taobao",
    title: "Taobao Chinese",
    level: "Practical",
    description:
      "Таобао, 拼多多, 得物 дээр хэрэглэгдэх бодит хятад үг, өгүүлбэрүүд.",
    lessons: 0,
    vocabulary: 0,
    status: "coming_soon",
    href: null,
  },
];
