import Image from "next/image";
import Link from "next/link";
import { APP_MAP, BOOKS, ROAD, SKILLS } from "@/components/guide/preface-content";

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
          <h1 className="bs-guide-title">Сайн уу. Би Балдан.</h1>
          <p className="bs-guide-lead">
            Энэ аппыг нэг удаа эхнээс нь тайлбарлая. Гурван минут.
          </p>
          <p className="bs-guide-say">
            Товчхондоо гуравхан юм. Номоо дагаж хичээлээ үзнэ. Үгээ цээжилнэ. Жинхэнэ шалгалтаар
            өөрийгөө шалгана. Бусад нь энэ гуравт туслах хэрэгсэл.
          </p>
          <nav className="bs-guide-toc" aria-label="Агуулга">
            <a href="#map">Хаана юу байдаг</a>
            <a href="#skills">Дасгал юуг сайжруулдаг</a>
            <a href="#books">Аль ном</a>
            <a href="#road">Замын зураг</a>
          </nav>
        </header>

        <section id="map" className="bs-guide-section">
          <h2 className="bs-guide-h2">1. Хаана юу байдаг</h2>
          <p className="bs-guide-p">Доод талд таван товч бий. Толь үргэлж дээр.</p>
          <ul className="bs-guide-map">
            {APP_MAP.map((item) => (
              <li key={item.name}>
                <Link href={item.href} className="bs-guide-map-item">
                  <span className="bs-guide-ic" aria-hidden>
                    {item.icon}
                  </span>
                  <span>
                    <b>{item.name}</b>
                    <span className="bs-guide-sub">{item.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="skills" className="bs-guide-section">
          <h2 className="bs-guide-h2">2. Дасгал бүр юуг сайжруулдаг</h2>
          <p className="bs-guide-p">Нэг ч дасгал зүгээр нэг байгаагүй. Тус бүр нэг чадвар.</p>
          <ul className="bs-guide-skills">
            {SKILLS.map((s) => (
              <li key={s.what} className="bs-guide-skill">
                <span className="bs-guide-ic" aria-hidden>
                  {s.icon}
                </span>
                <span>
                  <span className="bs-guide-skill-what">{s.what}</span>
                  <b className="bs-guide-skill-gives">→ {s.gives}</b>
                  <span className="bs-guide-sub">{s.note}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="bs-guide-say">
            Тоглоом бол амралт. Гэхдээ үг давтагдаж байгаа. Би хэлээгүй гэж бодоорой.
          </p>
        </section>

        <section id="books" className="bs-guide-section">
          <h2 className="bs-guide-h2">3. Аль номоор явах вэ</h2>
          <p className="bs-guide-p">Зорилгоосоо хамаарч нэгийг сонго. Бүгдийг зэрэг үзэх хэрэггүй.</p>
          <ul className="bs-guide-books">
            {BOOKS.map((b) => (
              <li key={b.name}>
                <Link href={b.href} className="bs-guide-book">
                  <b translate="no">{b.name}</b>
                  <span className="bs-guide-meta">{b.meta}</span>
                  <span className="bs-guide-sub">{b.forWhom}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="road" className="bs-guide-section">
          <h2 className="bs-guide-h2">4. Замын зураг</h2>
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
            Энэ аппад HSK 6 хүртэлх хичээл бүгд бий. Хүрэх эсэх нь надаас биш, чиний өдөр бүрийн
            хорин минутаас хамаарна. Би эндээ л байна.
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
