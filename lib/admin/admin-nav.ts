export type AdminNavItem = {
  href: string;
  label: string;
  icon: string;
  /** One line explaining what the page is for — shown in the settings index. */
  hint?: string;
  match: (pathname: string) => boolean;
  /** Зөвхөн админд (эзэмшигчид) харагдана; багшид нуугдана. */
  adminOnly?: boolean;
};

export type AdminNavSection = {
  title: string;
  /** Sub-line under the section heading, so the grouping explains itself. */
  description: string;
  items: AdminNavItem[];
};

/** Daily-use sidebar links — what content work actually touches. */
export const ADMIN_NAV_PRIMARY: AdminNavItem[] = [
  {
    href: "/admin/overview",
    label: "Контентын самбар",
    icon: "📊",
    hint: "Аппын агуулга хувиар нэг харцаар: хичээл, шалгалт, суралцагч, алдаа.",
    match: (p) => p.startsWith("/admin/overview"),
  },
  {
    href: "/admin/lessons",
    label: "Хичээл засах",
    icon: "📚",
    hint: "Бүх курсын хичээл: жагсаалт, засвар, нийтлэх, шинэ хичээл нэмэх.",
    match: (p) =>
      p.startsWith("/admin/lessons") &&
      p !== "/admin/lessons/new" &&
      !p.startsWith("/admin/import"),
  },
  {
    href: "/admin/lessons/new",
    label: "Шинэ хичээл",
    icon: "➕",
    hint: "Гараар шинэ хичээл үүсгэх.",
    match: (p) => p === "/admin/lessons/new",
  },
  {
    href: "/admin/import",
    label: "Багц импорт (ZIP)",
    icon: "📦",
    hint: "Бэлэн ZIP багцаас хичээл, шалгалт, бичлэг оруулах.",
    match: (p) => p.startsWith("/admin/import"),
  },
  {
    href: "/admin/source",
    label: "Номын эх",
    icon: "📖",
    hint: "HSK номын хичээл бүрийн агуулга — номд байгаагаар.",
    match: (p) => p.startsWith("/admin/source"),
  },
  {
    href: "/admin/bichleg",
    label: "Бичлэг",
    icon: "▶",
    hint: "Видео контент удирдах.",
    match: (p) => p.startsWith("/admin/bichleg"),
  },
  {
    href: "/admin/mock-tests/tutor-notes",
    label: "Загвар шалгалт (真题)",
    icon: "📝",
    hint: "Оруулсан шалгалтууд, асуулт бүрийн тайлбар ба «хувийн багш» тэмдэглэл.",
    match: (p) => p.startsWith("/admin/mock-tests"),
  },
];

/** Reporting and people — reviewed weekly rather than daily. */
export const ADMIN_NAV_INSIGHTS: AdminNavItem[] = [
  {
    href: "/admin/analytics",
    label: "Сурах тайлан",
    icon: "📈",
    hint: "Хичээл бүрийн гүйцэтгэл, хүндрэлтэй асуулт, үг.",
    match: (p) => p.startsWith("/admin/analytics"),
  },
  {
    href: "/admin/feedback",
    label: "Алдааны мэдээлэл",
    icon: "🐞",
    hint: "Хэрэглэгч/багшийн илгээсэн алдаа — дэлгэцийн зурагтай.",
    match: (p) => p.startsWith("/admin/feedback"),
  },
  {
    href: "/admin/learners",
    label: "Суралцагчид",
    icon: "🎓",
    hint: "Бүх суралцагч A–F үнэлгээтэй; нэг дээр нь дарвал дэлгэрэнгүй.",
    match: (p) => p.startsWith("/admin/learners"),
  },
  {
    href: "/admin/learner",
    label: "Нэг суралцагч",
    icon: "🧑‍🎓",
    hint: "Нэг хүний ахиц, гацсан цэг, сурсан үг.",
    match: (p) => p === "/admin/learner" || p.startsWith("/admin/learner?"),
  },
  {
    href: "/admin/center",
    label: "Сургалтын төв",
    icon: "🏢",
    hint: "Бүлгүүдийг багш, түвшин, үнэлгээгээр харьцуулах.",
    match: (p) => p === "/admin/center",
  },
  {
    href: "/admin/center/report",
    label: "Төвийн тайлан (хэвлэх)",
    icon: "🖨",
    hint: "Хэвлэхэд бэлэн нэгдсэн тайлан.",
    match: (p) => p.startsWith("/admin/center/report"),
  },
  {
    href: "/admin/center/certificate",
    label: "Гэрчилгээ",
    icon: "🎖",
    hint: "Курсээ дүүргэсэн сурагчид олгох бичиг.",
    match: (p) => p.startsWith("/admin/center/certificate"),
  },
  {
    href: "/admin/b2b",
    label: "Сургууль, анги",
    icon: "🏫",
    hint: "Байгууллага, анги, багшийн урилга, хамтрах хүсэлт.",
    match: (p) => p.startsWith("/admin/b2b"),
  },
  {
    href: "/admin/tasks",
    label: "Ажлын жагсаалт",
    icon: "✅",
    hint: "Контентын хийх ажил, хэн юу хариуцаж байгаа.",
    match: (p) => p.startsWith("/admin/tasks"),
  },
];

/** Collapsed by default — power-user and release tooling. */
export const ADMIN_NAV_ADVANCED: AdminNavItem[] = [
  {
    href: "/admin/guide",
    label: "Хэрэглэгчийн заавар",
    icon: "📖",
    hint: "Админы бүх ажлын алхам алхмаар бичсэн заавар.",
    match: (p) => p.startsWith("/admin/guide"),
  },
  {
    href: "/admin/settings",
    label: "Бүх хэрэгсэл",
    icon: "🧰",
    hint: "Ажлын талбарын бүх хуудасны жагсаалт нэг дор.",
    match: (p) => p.startsWith("/admin/settings"),
  },
  {
    href: "/admin/activity",
    label: "Үйлдлийн түүх",
    icon: "📋",
    hint: "Хэн юу өөрчилсөн бүртгэл.",
    match: (p) => p.startsWith("/admin/activity"),
  },
  {
    href: "/admin/system-check",
    label: "Системийн шалгалт",
    icon: "🔍",
    hint: "Холболт, тохиргооны эрүүл мэнд.",
    match: (p) => p.startsWith("/admin/system-check"),
  },
  {
    href: "/admin/prompts",
    label: "Prompt сан",
    icon: "💬",
    hint: "Контент бэлтгэх prompt-ууд.",
    match: (p) => p.startsWith("/admin/prompts"),
  },
  {
    href: "/admin/lesson-builder",
    label: "Хичээл угсрагч",
    icon: "🛠",
    hint: "Багцын бүтэц угсрах хэрэгсэл.",
    match: (p) => p.startsWith("/admin/lesson-builder"),
  },
  {
    href: "/admin/chat",
    label: "Чатын мэдээлэл",
    icon: "💬",
    hint: "Мэдээлсэн мессеж, түгжих.",
    match: (p) => p.startsWith("/admin/chat"),
  },
];

function pick(items: AdminNavItem[], hrefs: string[]): AdminNavItem[] {
  return hrefs
    .map((h) => items.find((i) => i.href === h))
    .filter((i): i is AdminNavItem => Boolean(i));
}

/** Багшийн өдөр тутмын ажил — анги, сурагч, даалгавар, тайлан. */
export const ADMIN_NAV_TEACHER: AdminNavItem[] = [
  {
    href: "/teacher/today",
    label: "Өнөөдөр",
    icon: "🏠",
    hint: "Ангийн байдал нэг харцаар: хэн сайн, хэн хоцорч байна, хэнд юу өгөх.",
    match: (p) => p === "/teacher/today" || p === "/admin",
  },
  {
    href: "/teacher/classes",
    label: "Миний ангиуд",
    icon: "👥",
    hint: "Анги үүсгэх, сурагч нэмэх, ангийн ахиц, ирц, шалгалт.",
    match: (p) => p.startsWith("/teacher/classes"),
  },
  {
    href: "/admin/learners",
    label: "Сурагчид",
    icon: "🎓",
    hint: "Апп ашиглаж буй бүх хүн нэрээрээ, A–F үнэлгээтэй.",
    match: (p) => p.startsWith("/admin/learner"),
    adminOnly: true,
  },
  {
    href: "/teacher/sets",
    label: "Миний дасгал",
    icon: "🧩",
    hint: "Өөрийн дасгал бэлдэх: тест, үг нөхөх, эвлүүлэх, ханз бичих.",
    match: (p) => p.startsWith("/teacher/sets"),
  },
  {
    href: "/teacher/assignments",
    label: "Даалгавар",
    icon: "📝",
    hint: "Даалгавар өгөх, хэн хийсэн/хийгээгүйг харах.",
    match: (p) => p.startsWith("/teacher/assignments"),
  },
  {
    href: "/admin/messages",
    label: "Мэдэгдэл явуулах",
    icon: "🔔",
    hint: "Сурагчдын утас руу мэдэгдэл явуулах, нэг хүнтэй чатлах.",
    match: (p) => p.startsWith("/admin/messages"),
    adminOnly: true,
  },
  {
    href: "/teacher/reports",
    label: "Тайлан",
    icon: "📈",
    hint: "Ангийн, сурагчийн, эцэг эхэд өгөх тайлан, гэрчилгээ.",
    match: (p) =>
      p.startsWith("/teacher/reports") ||
      p.startsWith("/admin/analytics") ||
      p.startsWith("/admin/center"),
  },
];

/** Хичээлийн сан — багш сонгож ангидаа өгнө, админ засна. */
export const ADMIN_NAV_LIBRARY: AdminNavItem[] = [
  {
    href: "/admin/dictionary",
    label: "Толь бичиг",
    icon: "📖",
    hint: "Үг бүрийн утга, синоним, жишээг хянаж батлах — ерөнхий редакторын самбар.",
    match: (p) => p.startsWith("/admin/dictionary"),
    adminOnly: true,
  },
  {
    href: "/teacher/library",
    label: "Хичээлүүд",
    icon: "📚",
    hint: "Бүх хичээл номоор бүлэглэсэн; «Ангид өгөх» товчтой.",
    match: (p) =>
      p.startsWith("/teacher/library") ||
      (p.startsWith("/admin/lessons") && p !== "/admin/lessons/new"),
  },
  {
    href: "/admin/mock-tests/tutor-notes",
    label: "Загвар шалгалт",
    icon: "🧾",
    hint: "HSK-ийн жинхэнэ шалгалтууд (真题), асуулт бүрийн тайлбар.",
    match: (p) => p.startsWith("/admin/mock-tests"),
    adminOnly: true,
  },
  {
    href: "/admin/bichleg",
    label: "Бичлэг",
    icon: "▶",
    hint: "Хадмалтай видео хичээлүүд.",
    match: (p) => p.startsWith("/admin/bichleg"),
    adminOnly: true,
  },
  {
    href: "/admin/import",
    label: "Шинээр оруулах",
    icon: "➕",
    hint: "Бэлэн багцаас (ZIP) хичээл, шалгалт, бичлэг оруулах.",
    match: (p) => p.startsWith("/admin/import") || p === "/admin/lessons/new",
    adminOnly: true,
  },
];

/** Бусад — алдаа, байгууллага, заавар. */
export const ADMIN_NAV_OTHER: AdminNavItem[] = [
  {
    href: "/admin/feedback",
    label: "Алдааны мэдээлэл",
    icon: "🐞",
    hint: "Хэрэглэгчдийн илгээсэн алдаа — хичээлээр бүлэглэсэн.",
    match: (p) => p.startsWith("/admin/feedback"),
    adminOnly: true,
  },
  {
    href: "/admin/teachers",
    label: "Багш нар",
    icon: "🧑‍🏫",
    hint: "Багшийн эрх хүссэн хүмүүсийг батлах, шаардлагатай бол хаах.",
    match: (p) => p.startsWith("/admin/teachers"),
    adminOnly: true,
  },
  {
    href: "/admin/devices",
    label: "Төхөөрөмжийн хязгаар",
    icon: "📱",
    hint: "Нэг бүртгэл = 1 утас + 1 компьютер; асаах, олон төхөөрөмжтэй бүртгэлүүд.",
    match: (p) => p.startsWith("/admin/devices"),
    adminOnly: true,
  },
  {
    href: "/admin/school-students",
    label: "Оюутны дугаар",
    icon: "🎓",
    hint: "МУИС-ийн оюутны үнэмлэхийн дугаарын жагсаалт, хэн баталгаажсан.",
    match: (p) => p.startsWith("/admin/school-students"),
    adminOnly: true,
  },
  {
    href: "/admin/b2b",
    label: "Сургууль, байгууллага",
    icon: "🏫",
    hint: "Хамтрагч сургууль, тэдний анги, багшийн урилга.",
    match: (p) => p.startsWith("/admin/b2b"),
    adminOnly: true,
  },
  {
    href: "/teacher/guide",
    label: "Заавар",
    icon: "❓",
    hint: "«Би … хиймээр байна» — алхам алхмаар заавар.",
    match: (p) => p.startsWith("/teacher/guide") || p.startsWith("/admin/guide"),
  },
];

/** Солонгос хэл — хятад хэлнийхтэй адил бүтэц: хичээл, сурагч, алдаа. Зөвхөн эзэмшигчид. */
export const ADMIN_NAV_KOREAN: AdminNavItem[] = [
  {
    href: "/admin/korean",
    label: "Хичээлүүд",
    icon: "🇰🇷",
    hint: "Солонгос хэлний бүх ном, хичээл; хэдэн хүн дуусгасан.",
    match: (p) => p === "/admin/korean",
    adminOnly: true,
  },
  {
    href: "/admin/korean/learners",
    label: "Сурагчид",
    icon: "🎓",
    hint: "Солонгос хэл сурч буй хүн бүрийн ахиц.",
    match: (p) => p.startsWith("/admin/korean/learners"),
    adminOnly: true,
  },
  {
    href: "/korean/shalgah",
    label: "Хичээл шалгах",
    icon: "✅",
    hint: "Бичвэр, дуу, орчуулгыг нэг нэгээр гүйлгэж шалгаад алдаатайг тэмдэглэх.",
    match: () => false,
    adminOnly: true,
  },
  {
    href: "/admin/feedback?stage=ko-review",
    label: "Алдааны жагсаалт",
    icon: "🐞",
    hint: "Шалгагчийн тэмдэглэсэн солонгос хичээлийн алдаа.",
    match: () => false,
    adminOnly: true,
  },
];

/** Солонгос тал — «Багшийн ажил»: хятадынхтай ижил, зөвхөн «Сурагчид» нь солонгос сурагчид. */
export const ADMIN_NAV_TEACHER_KO: AdminNavItem[] = ADMIN_NAV_TEACHER.map((i) =>
  i.href === "/admin/learners"
    ? {
        ...i,
        href: "/admin/korean/learners",
        hint: "Солонгос хэл сурч буй хүн бүр нэрээрээ, A–F үнэлгээтэй.",
        match: (p: string) => p.startsWith("/admin/korean/learners") || p === "/admin/learner",
      }
    : i,
);

/** Солонгос тал — «Хичээлийн сан»: хятадынхтай ижил дараалал. */
export const ADMIN_NAV_LIBRARY_KO: AdminNavItem[] = [
  {
    href: "/admin/korean/dictionary",
    label: "Толь бичиг",
    icon: "📖",
    hint: "Солонгос–монгол толь (50,000 үг): үг хайж шалгах, алдаатайг тэмдэглэх.",
    match: (p) => p.startsWith("/admin/korean/dictionary"),
    adminOnly: true,
  },
  {
    href: "/admin/korean",
    label: "Хичээлүүд",
    icon: "📚",
    hint: "Солонгос хэлний бүх ном, хичээл; хэдэн хүн дуусгасан, хаана их алддаг.",
    match: (p) => p === "/admin/korean",
    adminOnly: true,
  },
  {
    href: "/korean/shalgah",
    label: "Хичээл шалгах",
    icon: "✅",
    hint: "Бичвэр, дуу, орчуулгыг нэг нэгээр гүйлгэж шалгаад алдаатайг тэмдэглэх.",
    match: () => false,
    adminOnly: true,
  },
  {
    href: "/admin/korean/topik",
    label: "Загвар шалгалт (TOPIK)",
    icon: "🧾",
    hint: "TOPIK-ийн материал, өдрийн 5 асуулт, шалгалтын жагсаалт.",
    match: (p) => p.startsWith("/admin/korean/topik"),
    adminOnly: true,
  },
  {
    href: "/admin/korean/bichleg",
    label: "Бичлэг",
    icon: "▶",
    hint: "Солонгос хадмалтай бичлэг, жинхэнэ ярианы сонсгол.",
    match: (p) => p.startsWith("/admin/korean/bichleg"),
    adminOnly: true,
  },
  {
    href: "/admin/import/korean",
    label: "Шинээр оруулах",
    icon: "➕",
    hint: "Солонгос номын хичээлийн бэлэн багц (ZIP) оруулах.",
    match: (p) => p.startsWith("/admin/import/korean"),
    adminOnly: true,
  },
];

/** Солонгос тал — «Бусад»: алдааны жагсаалт нь солонгос хичээлийнх, бусад нь нийтийн. */
export const ADMIN_NAV_OTHER_KO: AdminNavItem[] = ADMIN_NAV_OTHER.map((i) =>
  i.href === "/admin/feedback"
    ? {
        ...i,
        href: "/admin/feedback?stage=ko-review",
        hint: "Шалгагчийн тэмдэглэсэн солонгос хичээлийн алдаа.",
      }
    : i,
);

/** Цэс 3 бүлэгт: Багшийн ажил → Хичээлийн сан → Бусад. «Систем» тусдаа, хураалттай. */
export const ADMIN_NAV_SECTIONS: AdminNavSection[] = [
  {
    title: "Багшийн ажил",
    description: "Анги, сурагч, даалгавар",
    items: ADMIN_NAV_TEACHER,
  },
  {
    title: "Хичээлийн сан",
    description: "Бэлэн хичээл, шалгалт, бичлэг",
    items: ADMIN_NAV_LIBRARY,
  },
  {
    title: "Бусад",
    description: "Алдаа, байгууллага, заавар",
    items: ADMIN_NAV_OTHER,
  },
];

/** Солонгос тал — дээд мөрний «Хятад хэл | Солонгос хэл» солигчоор. Бүтэц нь хятадынхтай яг ижил. */
export const ADMIN_NAV_SECTIONS_KO: AdminNavSection[] = [
  {
    title: "Багшийн ажил",
    description: "Солонгос анги, сурагч, даалгавар",
    items: ADMIN_NAV_TEACHER_KO,
  },
  {
    title: "Хичээлийн сан",
    description: "Солонгос хичээл, TOPIK, бичлэг",
    items: ADMIN_NAV_LIBRARY_KO,
  },
  {
    title: "Бусад",
    description: "Алдаа, байгууллага, заавар",
    items: ADMIN_NAV_OTHER_KO,
  },
];

export function adminNavSections(lang: "zh" | "ko"): AdminNavSection[] {
  return lang === "ko" ? ADMIN_NAV_SECTIONS_KO : ADMIN_NAV_SECTIONS;
}

/** «Систем» — ховор хэрэглэгдэх, зөвхөн эзэмшигчид. Цэсэнд хураалттай. */
export const ADMIN_NAV_SYSTEM: AdminNavItem[] = [
  ...pick(ADMIN_NAV_PRIMARY, ["/admin/overview", "/admin/source"]),
  ...pick(ADMIN_NAV_INSIGHTS, ["/admin/tasks"]),
  ...ADMIN_NAV_ADVANCED.filter((i) => i.href !== "/admin/guide"),
].map((i) => ({ ...i, adminOnly: true }));

export const ADMIN_NAV_SECONDARY: AdminNavItem[] = [
  {
    href: "/",
    label: "Сурагчийн апп",
    icon: "🏠",
    match: () => false,
  },
];

/** Every navigable admin destination — used for titles and the settings index. */
export const ADMIN_NAV_ALL: AdminNavItem[] = [
  ...ADMIN_NAV_TEACHER,
  ...ADMIN_NAV_LIBRARY,
  ...ADMIN_NAV_OTHER,
  ...ADMIN_NAV_KOREAN,
  ...ADMIN_NAV_LIBRARY_KO,
  ...ADMIN_NAV_PRIMARY,
  ...ADMIN_NAV_INSIGHTS,
  ...ADMIN_NAV_ADVANCED,
];

export function resolveAdminPageTitle(pathname: string): string {
  if (pathname === "/admin" || pathname === "/teacher/today") return "Өнөөдөр";
  if (pathname === "/admin/lessons/new") return "Шинэ хичээл";
  if (pathname === "/teacher/classes/new") return "Шинэ анги";
  if (pathname === "/teacher/assignments/new") return "Даалгавар өгөх";
  if (/^\/teacher\/classes\/[^/]+\/students\/[^/]+$/.test(pathname)) {
    return "Сурагчийн хуудас";
  }
  if (/^\/teacher\/assignments\/[^/]+$/.test(pathname)) {
    return "Даалгаврын үр дүн";
  }
  if (pathname.startsWith("/admin/korean/learners")) return "Солонгос хэл — сурагчид";
  if (pathname.startsWith("/admin/korean/dictionary")) return "Солонгос хэл — толь бичиг";
  if (pathname.startsWith("/admin/korean/topik")) return "Солонгос хэл — TOPIK";
  if (pathname.startsWith("/admin/korean/bichleg")) return "Солонгос хэл — бичлэг";
  if (pathname.startsWith("/admin/import/korean")) return "Солонгос хэл — шинээр оруулах";
  if (pathname.startsWith("/admin/korean")) return "Солонгос хэл";
  if (pathname.startsWith("/admin/lessons")) return "Хичээлүүд (засвар)";
  if (pathname.startsWith("/admin/learner")) return "Сурагчид";
  if (pathname.startsWith("/admin/analytics")) return "Сурах тайлан";
  if (pathname.startsWith("/admin/center")) return "Сургалтын төв";

  if (pathname.includes("/admin/lessons/") && pathname.includes("/edit")) {
    return "Хичээл засах";
  }
  if (pathname.includes("/admin/lessons/") && pathname.includes("/teacher")) {
    return "Багшийн давхарга";
  }

  const match = ADMIN_NAV_ALL.find((item) => item.match(pathname));
  return match?.label ?? "Админ";
}
