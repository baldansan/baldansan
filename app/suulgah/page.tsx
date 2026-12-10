import Image from "next/image";
import Link from "next/link";
import { InstallAppGuide, InstallBenefits } from "@/components/intro/install-app-guide";

export const metadata = {
  title: "Утсандаа апп болгож суулгах",
  description:
    "Бөөндөө Сурцгаая-г утасныхаа нүүр дэлгэцэд апп болгож суулгах заавар. Татах юмгүй, 1 минут, үнэгүй.",
  openGraph: {
    title: "Утсандаа апп болгож суулгаарай — Бөөндөө Сурцгаая",
    description: "Нэг товшоод орно, Тэмээ багш өдөр бүр сануулна. Дэлгүүрээс юу ч татахгүй, 1 минут, үнэгүй.",
    siteName: "Бөөндөө Сурцгаая",
    locale: "mn_MN",
    type: "website",
    images: [{ url: "/og/suulgah.jpg", width: 1200, height: 630, alt: "Утсандаа апп болгож суулгаарай — Бөөндөө Сурцгаая" }],
  },
  twitter: { card: "summary_large_image", title: "Утсандаа апп болгож суулгаарай — Бөөндөө Сурцгаая", description: "Нэг товшоод орно, Тэмээ багш өдөр бүр сануулна. Дэлгүүрээс юу ч татахгүй, 1 минут, үнэгүй.", images: ["/og/suulgah.jpg"] },
};

const FAQ: { q: string; a: string }[] = [
  {
    q: "App Store, Play Store-оос татах уу?",
    a: "Үгүй. Дэлгүүрээс юу ч татахгүй. Хөтчөөсөө «Нүүр дэлгэцэд нэмэх» гэдгийг дарахад л нүүр дэлгэц дээр чинь «Тэмээ багш» гэсэн дүрс гарч ирнэ. Тэрийг дарахад апп шиг нээгдэнэ.",
  },
  {
    q: "Утасны зай их эзлэх үү?",
    a: "Бараг эзлэхгүй. Хичээл, бичлэг чинь интернэтээс уншигддаг тул утсанд том файл суухгүй.",
  },
  {
    q: "Сурсан зүйл, оноо маань алга болох уу?",
    a: "Үгүй. Бүх явц чинь бүртгэл дээр чинь хадгалагддаг. iPhone дээр суулгасны дараа эхний удаа дахин нэвтрэхийг асууна, нэвтрэхэд бүгд байрандаа байна.",
  },
  {
    q: "Threads, Facebook, Instagram-аас нээгээд суулгаж болохгүй байна",
    a: "Тэр аппууд дотроо өөрийн жижиг хөтчөөр нээдэг, тэндээс суулгаж болдоггүй. iPhone бол Safari-аар, Android бол Chrome-оор surtsgaay.buunduu.mn хаягийг нээгээд суулгана. Дээрх заавар чамайг аль хөтчөөс нээснийг таниад зөв товчийг үзүүлнэ.",
  },
  {
    q: "Сануулга ирэхгүй байна",
    a: "Сануулга зөвхөн нүүр дэлгэцээс (суулгасан аппаар) нээсэн үед асаагддаг. Аппаа нээгээд «Өдөр бүр сануулах уу?» гэсэн дээр «Тийм» гэж дараарай. Цагийг нь дараа «Сануулга» хэсгээс өөрчилж болно.",
  },
  {
    q: "Устгамаар бол яах вэ?",
    a: "Бусад апптай адилхан. Дүрс дээр удаан дараад «Устгах» гэхэд болно. Бүртгэл, явц чинь устахгүй.",
  },
];

export default function InstallPage() {
  return (
    <main className="bs-guide">
      <div className="bs-guide-inner">
        <Link href="/home" className="bs-guide-back">
          ← Нүүр
        </Link>

        <header className="bs-guide-hero">
          <Image
            src="/temee/v3/wave.webp"
            alt="Тэмээ багш Балдан гар даллаж байна"
            width={160}
            height={160}
            style={{ width: 132, height: 132, objectFit: "contain", margin: "0 auto", display: "block" }}
            priority
          />
          <p className="bs-guide-kicker">1 минут · үнэгүй · татах юмгүй</p>
          <h1 className="bs-guide-title">Утсандаа апп болгож суулгаарай</h1>
          <p className="bs-guide-lead">
            Хэл сурахад хамгийн хэцүү нь өдөр бүр буцаж ирэх. Холбоосоо хайж олох гэсээр байтал хүн
            мартчихдаг. Нүүр дэлгэц дээрээ байвал нэг товшоод л орно, багш нь өдөр бүр сануулна.
          </p>
        </header>

        <h2 className="bs-suulgah-h2">Суулгавал юу өөр болох вэ?</h2>
        <InstallBenefits />

        <h2 className="bs-suulgah-h2">Яаж суулгах вэ? 3 алхам</h2>
        <InstallAppGuide variant="page" />

        <h2 className="bs-suulgah-h2">Түгээмэл асуулт</h2>
        <div className="bs-suulgah-faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>

        <Link href="/home" className="bs-inst-btn bs-inst-btn--link" style={{ marginTop: 22 }}>
          Хичээл рүү орох →
        </Link>
      </div>
    </main>
  );
}
