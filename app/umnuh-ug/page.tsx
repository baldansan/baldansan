import Image from "next/image";
import Link from "next/link";
import { APP_MAP, PARTS, ROAD } from "@/components/guide/preface-content";

export const metadata = {
  title: "Өмнөх үг",
  description:
    "Бөөндөө Сурцгаая апп: хаана нь юу байдаг, дасгал бүр юуг сайжруулдаг, аль номоор явбал хаана хүрэх вэ.",
};

export default function PrefacePage() {
  return (
    <main className="bs-guide">
      <div className="bs-guide-inner">
        <Link href="/home" className="bs-guide-back">
          ← Нүүр
        </Link>

        <header className="bs-guide-hero">
          <Image
            src="/intro/v2-2.webp"
            alt="Тэмээ багш Балдан самбарын өмнө"
            width={1024}
            height={688}
            className="bs-guide-hero-img"
            priority
          />
          <p className="bs-guide-kicker">Өмнөх үг</p>
          <h1 className="bs-guide-title">Энэ аппыг яагаад, яаж хийсэн бэ</h1>
          <p className="bs-guide-lead">
            Хэсэг бүрийг нэг шалтгаантай хийсэн. Юунд хэрэгтэйг нь мэдэж байвал сурахад чинь илүү
            тус болно. Тэгээд багш нь нэг бүрчлэн тайлбарлая.
          </p>
          <ul className="bs-guide-chips">
            {APP_MAP.map((item) => (
              <li key={item.name}>
                <Link href={item.href} className="bs-guide-chip">
                  <span aria-hidden>{item.icon}</span>
                  <b>{item.name}</b>
                  <span className="bs-guide-chip-sub">{item.text}</span>
                </Link>
              </li>
            ))}
          </ul>
          <nav className="bs-guide-toc" aria-label="Агуулга">
            {PARTS.map((part) => (
              <a key={part.id} href={`#${part.id}`}>
                {part.title}
              </a>
            ))}
            <a href="#road">Замын зураг</a>
          </nav>
        </header>

        {PARTS.map((part) => (
          <section key={part.id} id={part.id} className="bs-guide-section bs-guide-part">
            <h2 className="bs-guide-h2">
              <span className="bs-guide-ic" aria-hidden>
                {part.icon}
              </span>
              {part.title}
            </h2>
            {part.body.map((text, i) => (
              <p key={i} className="bs-guide-text">
                {text}
              </p>
            ))}
            {part.heart ? <p className="bs-guide-say">{part.heart}</p> : null}
            {part.href && part.cta ? (
              <Link href={part.href} className="bs-guide-link">
                {part.cta} →
              </Link>
            ) : null}
          </section>
        ))}

        <section id="road" className="bs-guide-section">
          <h2 className="bs-guide-h2">Замын зураг: HSK 1 → 6</h2>
          <p className="bs-guide-p">
            HSK стандарт курсээр эхнээс нь явбал. Үгийн тоо бол энэ аппын хичээлүүдэд байгаа тоо.
          </p>
          <ol className="bs-guide-road">
            {ROAD.map((stop) => (
              <li key={stop.level} className="bs-guide-stop">
                <span className="bs-guide-stop-dot" aria-hidden>
                  {stop.level}
                </span>
                <div className="bs-guide-stop-body">
                  <p className="bs-guide-stop-head">
                    <b>HSK {stop.level}</b>
                    <span>
                      нийт {stop.words.toLocaleString("en-US")} үг · {stop.lessons} хичээл
                    </span>
                  </p>
                  <p className="bs-guide-stop-can">{stop.can}</p>
                  <p className="bs-guide-stop-time">Эхнээс тоолоход ойролцоогоор {stop.time}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="bs-guide-note">
            Хугацааг өдөрт 10 шинэ үг гэж тооцсон. Зөвхөн үгийн тоо. Дүрэм, сонсгол, бичих тусдаа
            цаг авна. Тэгэхээр үүнээс удаан гарвал хэвийн.
          </p>
        </section>

        <section className="bs-guide-section bs-guide-end">
          <p className="bs-guide-say">
            Энэ бүхнийг хэрэгтэй гэж бодоод та нарт зориулж хийсэн юм шүү. Хэрэгтэй нэг л хүн
            байсан ч түүнд зориулав. Одоо чамд хичээх л үлдлээ. Амжилт ♡
          </p>
          <div className="bs-guide-cta">
            <Link href="/home" className="bs-guide-btn">
              Хичээлээ эхлэх
            </Link>
            <Link href="/nom" className="bs-guide-btn bs-guide-btn--ghost">
              Ном сонгох
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
