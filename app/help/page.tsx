import Link from "next/link";
import { PublicPageShell } from "@/components/public-page-shell";
import { ctaOutlineClass, ctaPrimaryClass } from "@/components/ui/cta-button-row";
import { AUDIO_CMN_ATTRIBUTION } from "@/lib/tts/audio-cmn";
import { HANZI_DECOMPOSITION_ATTRIBUTION } from "@/lib/hanzi/char-breakdown-full";

export const metadata = {
  title: "Тусламж — Бөөндөө Сурцгаая",
  description: "Түгээмэл асуултууд — account, ахиц, quiz, давталт.",
};

const faqs = [
  {
    q: "Энэ app яаж ажилладаг вэ?",
    a: "Курс сонго → хичээл үзэх → үгийн сан → quiz → давталт. Дэлгэрэнгүй: /onboarding",
  },
  {
    q: "Account хэрэгтэй юу?",
    a: "Заавал биш. Guest төхөөрөмж дээр ахиц хадгална. Account нэвтэрвэл ахиц cloud дээр хадгалагдана.",
  },
  {
    q: "Guest ахиц яах вэ?",
    a: "Профайл дээр нэвтэрсний дараа local ахицыг account руу sync хийх боломжтой.",
  },
  {
    q: "Quiz оноо хаана хадгалагдах вэ?",
    a: "Guest: browser localStorage. Нэвтэрсэн: Supabase account.",
  },
  {
    q: "Үгийн давталт гэж юу вэ?",
    a: "Сурсан гэж тэмдэглэсэн үгсийг /review хэсэгт давтан харах.",
  },
  {
    q: "Хятад хэлний түвшнээ яаж сонгох вэ?",
    a: "/courses дээр HSK4, HSK5, Taobao чиглэл байна. Одоогоор HSK5 бүрэн бэлэн.",
  },
  {
    q: "Төлбөртэй болох уу?",
    a: "Ирээдүйд төлөвлөгдсөн. Одоогоор /pricing — төлбөр идэвхгүй.",
  },
  {
    q: "Алдаа гарвал яах вэ?",
    a: "/feedback хуудас дээр template copy хийж илгээнэ үү.",
  },
];

export default function HelpPage() {
  return (
    <PublicPageShell active="help">
      <section>
        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
          Тусламж / FAQ
        </h1>
        <p className="mt-2 text-slate-600">Түгээмэл асуултууд</p>
      </section>

      <div className="flex flex-col gap-4">
        {faqs.map((item) => (
          <article
            key={item.q}
            className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:rounded-3xl"
          >
            <h2 className="font-semibold text-slate-900">{item.q}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{item.a}</p>
          </article>
        ))}
      </div>

      <article className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:rounded-3xl">
        <h2 className="font-semibold text-slate-900">
          Нээлттэй эх сурвалжууд
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Ханзны зурлагын өгөгдөл: Hanzi Writer / Make Me a Hanzi (MIT, Arphic
          PL). HSK 3.0 үг, ханз, бичгийн жагсаалт:{" "}
          <a
            href="https://github.com/krmanik/HSK-3.0"
            className="font-semibold text-emerald-700"
            target="_blank"
            rel="noreferrer"
          >
            krmanik/HSK-3.0
          </a>{" "}
          (CC BY-SA 4.0), CC-CEDICT толь (CC BY-SA 4.0). Эдгээр өгөгдлөөс
          үүсмэл жагсаалтууд мөн CC BY-SA 4.0 нөхцөлтэй. Гараар зурж ханз
          таних:{" "}
          <a
            href="https://github.com/gugray/HanziLookupJS"
            className="font-semibold text-emerald-700"
            target="_blank"
            rel="noreferrer"
          >
            HanziLookupJS
          </a>{" "}
          (GPL; өгөгдөл нь Make Me a Hanzi-гаас, Arphic PL — лицензүүд
          /vendor/hanzilookup/ хавтаст хамт тархана).
        </p>
      </article>

      <p className="text-xs text-slate-500">{AUDIO_CMN_ATTRIBUTION}</p>
      <p className="text-xs text-slate-500">{HANZI_DECOMPOSITION_ATTRIBUTION}</p>

      <article className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:rounded-3xl">
        <h2 className="font-semibold text-slate-900">
          Уншлагын сан (文库) — эх сурвалж, лиценз
        </h2>
        <ul className="mt-2 space-y-1 text-xs leading-5 text-slate-600" translate="no">
          <li>
            Хүүхдийн зурагт ном: Global Storybooks / African Storybook (CC BY 4.0, CC BY 3.0;
            globalstorybooks.net, africanstorybook.org) — зохиогч, зураач, уншигчийн нэр ном
            бүрийн дор. StoryWeaver / Pratham Books (CC BY 4.0; storyweaver.org.in) — «Story
            Attribution» текстийг ном бүрийн дор бүтнээр нь үзүүлнэ.
          </li>
          <li>
            Сонгодог бичвэр (三字经, 弟子规, 千字文, 唐诗三百首, 宋词三百首 …): нийтийн өмч; өгөгдөл
            chinese-poetry (github.com/chinese-poetry/chinese-poetry, MIT). Пиньинь — pypinyin
            (MIT), олон дуудлагатай ханзад алдаа байж болно.
          </li>
          <li>
            成语 · 谚语 · 歇后语: Wiktionary (en.wiktionary.org, CC BY-SA 4.0) — хэллэг бүр дээр
            эх хуудасны холбоос. 成语 үлгэр домгийн эх: Wikisource (нийтийн өмч).
          </li>
          <li>
            Жишээ өгүүлбэр: Tatoeba (tatoeba.org, CC BY 2.0 FR — өгүүлбэр бүрийн зохиогч
            attribution талбарт), Zhongdex by SayMei (github.com/saymei/zhongdex, CC BY-SA 4.0).
          </li>
          <li>
            Үеийн дуудлага: audio-cmn (hugolpz/audio-cmn, CC BY-SA), Lingua Libre (CC BY-SA 4.0).
            HSK 3.0 ханзны жагсаалт, 识字 300 (通用规范汉字表 — Хятадын засгийн газрын албан
            баримт).
          </li>
          <li>
            CC BY-SA материалаас үүсмэл жагсаалтууд мөн CC BY-SA нөхцөлтэй. Хятад–монгол
            зэрэгцүүлсэн текст: NTREX-128 (CC BY-SA 4.0), Tatoeba (21 өгүүлбэр).
          </li>
        </ul>
      </article>

      <section className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Link href="/courses" className={ctaPrimaryClass}>
          Хичээлүүд
        </Link>
        <Link href="/onboarding" className={ctaOutlineClass}>
          Заавар
        </Link>
        <Link href="/feedback" className={ctaOutlineClass}>
          Санал хүсэлт
        </Link>
      </section>
    </PublicPageShell>
  );
}
