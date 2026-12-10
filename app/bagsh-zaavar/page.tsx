import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = {
  title: "Багш нарт зориулсан заавар",
  description:
    "Бөөндөө Сурцгаая: багшийн эрх авах, анги үүсгэх, оюутнаа оруулах, даалгавар өгөх, дүнг харах. 6 алхам, зурагтай.",
  openGraph: {
    title: "Багш нарт: ангиа аппад оруулах заавар — Бөөндөө Сурцгаая",
    description: "Анги үүсгэх, дасгал зохиох, хэн юун дээр алдсаныг харах. 6 алхам, зурагтай.",
    siteName: "Бөөндөө Сурцгаая",
    locale: "mn_MN",
    type: "website",
    images: [{ url: "/og/bagsh.jpg", width: 1200, height: 630, alt: "Багш нарт: ангиа аппад оруулах заавар — Бөөндөө Сурцгаая" }],
  },
  twitter: { card: "summary_large_image", title: "Багш нарт: ангиа аппад оруулах заавар — Бөөндөө Сурцгаая", description: "Анги үүсгэх, дасгал зохиох, хэн юун дээр алдсаныг харах. 6 алхам, зурагтай.", images: ["/og/bagsh.jpg"] },
};

/** Аппын дэлгэцийг дуурайсан жижиг зураг (жинхэнэ дэлгэцийн бүтэцтэй, жишээ өгөгдөлтэй). */
function Screen({ bar, children }: { bar: string; children: ReactNode }) {
  return (
    <figure className="bz-screen" aria-label={`Дэлгэцийн жишээ: ${bar}`}>
      <div className="bz-bar">
        <i />
        <i />
        <i />
        <span>{bar}</span>
      </div>
      <div className="bz-body">{children}</div>
      <figcaption>Жишээ зураг. Доторх нэр, тоо бол жишээ.</figcaption>
    </figure>
  );
}

function Pin({ n }: { n: number }) {
  return <b className="bz-pin">{n}</b>;
}

type StepDef = {
  id: string;
  title: string;
  why: string;
  todo: ReactNode[];
  screen: ReactNode;
  tip?: string;
};

const STEPS: StepDef[] = [
  {
    id: "burtgel",
    title: "Бүртгүүлээд багшийн эрхээ хүс",
    why: "Багшийн хэсэг зөвхөн батлагдсан багшид нээгддэг. Ингэснээр оюутны дүн, алдааг гадны хүн харах боломжгүй болно.",
    todo: [
      <>
        Утас эсвэл компьютерээсээ <b>surtsgaay.buunduu.mn</b> хаягаар ороод <b>Бүртгүүлэх</b> дээр
        дарж бүртгэлээ нээнэ.
      </>,
      <>
        Нэвтэрсний дараа <b>surtsgaay.buunduu.mn/teacher</b> хаягаар орно. «Багшийн эрх хүсэх»
        маягт гарна. Нэр, сургуулиа бичээд илгээнэ.
      </>,
      <>
        Хүсэлтийг чинь бид өөрсдөө нэг бүрчлэн шалгаж батална. Батлагдмагц багшийн цэс нээгдэнэ.
      </>,
    ],
    screen: (
      <Screen bar="Багшийн эрх хүсэх">
        <label className="bz-field">
          Овог нэр <span>Б. Сарангэрэл</span>
        </label>
        <label className="bz-field">
          Сургууль <span>МУИС, Хятад судлалын тэнхим</span>
        </label>
        <div className="bz-btn">
          <Pin n={2} /> Хүсэлт илгээх
        </div>
        <p className="bz-note">⏳ Хүсэлт очлоо. Батлагдахыг хүлээж байна.</p>
      </Screen>
    ),
    tip: "Уулзалтын үеэр хүсэлтээ илгээвэл бид тэр дор нь батална.",
  },
  {
    id: "angi",
    title: "Ангиа үүсгэ",
    why: "Анги бол та болон оюутнуудыг чинь холбодог зүйл. Нэг багш хэдэн ч ангитай байж болно: 1-р курс, 2-р курс, оройн анги гэх мэт.",
    todo: [
      <>
        Зүүн талын цэснээс <b>Миний ангиуд</b> → <b>Шинэ анги</b>.
      </>,
      <>Ангийн нэр, түвшнээ (HSK 1–6) сонгоод хадгална.</>,
      <>
        Анги үүсмэгц <b>6 оронтой код</b> гарч ирнэ. Энэ код л оюутнуудад чинь хэрэгтэй.
      </>,
    ],
    screen: (
      <Screen bar="Миний ангиуд">
        <div className="bz-card">
          <b>Хятад хэл · 2-р курс А</b>
          <small>HSK 3 · 0 сурагч</small>
          <div className="bz-code">
            <Pin n={3} />
            <span>4</span>
            <span>8</span>
            <span>2</span>
            <span>9</span>
            <span>1</span>
            <span>6</span>
          </div>
          <small>Ангийн код. Оюутнууддаа өгнө.</small>
        </div>
        <div className="bz-btn bz-btn--ghost">
          <Pin n={1} /> ＋ Шинэ анги
        </div>
      </Screen>
    ),
  },
  {
    id: "oyutan",
    title: "Оюутнуудаа оруул",
    why: "Та оюутныг нэг бүрчлэн гараар бүртгэх шаардлагагүй. Кодоо самбар дээр бичээд өгөхөд оюутнууд өөрсдөө 1 минутад нэгдэнэ.",
    todo: [
      <>
        Оюутан <b>surtsgaay.buunduu.mn</b>-д бүртгүүлээд нэвтэрнэ.
      </>,
      <>
        <b>surtsgaay.buunduu.mn/join</b> хаягаар ороод таны өгсөн <b>6 оронтой кодыг</b> бичнэ.
        Ангийн нэр шууд гарч ирнэ, «Нэгдэх» дарна.
      </>,
      <>
        МУИС-ийн оюутан бол <b>Профайл → Оюутны үнэмлэх</b> хэсэгт үнэмлэхийн дугаараа оруулна.
        Тэгвэл таны жагсаалтад жинхэнэ овог нэрээрээ гарна.
      </>,
    ],
    screen: (
      <Screen bar="Ангид нэгдэх (оюутны утас)">
        <p className="bz-q">Багшаас авсан 6 оронтой кодоо бич</p>
        <div className="bz-code bz-code--in">
          <Pin n={2} />
          <span>4</span>
          <span>8</span>
          <span>2</span>
          <span>9</span>
          <span>1</span>
          <span>6</span>
        </div>
        <p className="bz-note">✓ Хятад хэл · 2-р курс А · Б. Сарангэрэл багш</p>
        <div className="bz-btn">Нэгдэх</div>
      </Screen>
    ),
    tip: "Оюутнуудад «утсандаа апп болгож суулга» гэж хэлээрэй: surtsgaay.buunduu.mn/suulgah. Суулгасан оюутанд даалгаврын сануулга очдог.",
  },
  {
    id: "daalgavar",
    title: "Даалгавар өг",
    why: "Хоёр янзаар өгч болно. Аппад байгаа номын хичээлийг (发展汉语, HSK 标准教程, шинэ HSK 3.0) тэр чигээр нь өгөх, эсвэл өөрөө дасгал зохиож өгөх.",
    todo: [
      <>
        <b>Номын хичээл өгөх:</b> цэснээс <b>Даалгавар</b> → анги, ном, хичээлээ сонгоод дуусах
        өдрийг тавина.
      </>,
      <>
        <b>Өөрөө дасгал зохиох:</b> цэснээс <b>Миний дасгал</b> → <b>Шинэ дасгал</b>. 7 төрөл бий:
        сонгох тест, зөв/буруу, үг нөхөх, өгүүлбэр эвлүүлэх, хос тааруулах, бичиж хариулах, ханз
        гараар бичих. Нэг дасгалд хольж болно.
      </>,
      <>
        Асуултаа Excel дээр бэлдсэн бол хуулаад шууд буулгаж болно. Дасгалаа хадгалаад{" "}
        <b>Ангид өгөх</b> дарна.
      </>,
      <>
        Бусад багшийн хуваалцсан дасгалыг <b>Багш нарын сан</b> табаас хуулж аваад засаж ашиглаж
        болно.
      </>,
    ],
    screen: (
      <Screen bar="Миний дасгал · Шинэ дасгал">
        <div className="bz-tabs">
          <span className="on">Сонгох</span>
          <span>Зөв/буруу</span>
          <span>Үг нөхөх</span>
          <span>Эвлүүлэх</span>
          <span>Хос</span>
          <span>Бичих</span>
          <span>Ханз</span>
        </div>
        <label className="bz-field">
          Асуулт <span translate="no">他＿＿是我们的老师。</span>
        </label>
        <div className="bz-opts" translate="no">
          <span className="ok">毕竟 ✓</span>
          <span>逐渐</span>
          <span>居然</span>
        </div>
        <div className="bz-row">
          <div className="bz-btn bz-btn--ghost">Excel-ээс буулгах</div>
          <div className="bz-btn">
            <Pin n={3} /> Ангид өгөх
          </div>
        </div>
      </Screen>
    ),
    tip: "Аппад дасгалыг автоматаар үүсгэдэг зүйл байхгүй. Асуулт бүр таны өөрийн бичсэн асуулт байна.",
  },
  {
    id: "dun",
    title: "Хэн хийснийг, анги юун дээр алдсаныг хар",
    why: "Дэвтэр хурааж шалгах шаардлагагүй. Хэн хийсэн, хэн хийгээгүй, анги ямар асуулт дээр хамгийн их алдсан нь шууд гарч ирнэ. Дараагийн хичээл дээрээ юуг дахин тайлбарлахаа эндээс мэднэ.",
    todo: [
      <>
        <b>Өнөөдөр</b> хуудас: ангийн сул 3 хэсэг, хамгийн олон хүн алдсан 3 асуулт, ханз бичсэн
        дундаж.
      </>,
      <>
        Дасгалын <b>Дүн</b> хуудас: бүрэн хийсэн хүний тоо, дундаж, хийгээгүй хүмүүсийн нэрс,
        асуулт бүр дээр хэн юу гэж хариулсан.
      </>,
      <>
        Сурагчийн нэр дээр дарвал тухайн хүний хуудас нээгдэнэ: даалгаврууд, зөв хариултын хувь,
        цээжилсэн ханз, сүүлд хэзээ орсон.
      </>,
    ],
    screen: (
      <Screen bar="Дүн · HSK5 богино сорил">
        <div className="bz-kpis">
          <div>
            <b>24/28</b>
            <small>хийсэн</small>
          </div>
          <div>
            <b>78%</b>
            <small>дундаж</small>
          </div>
          <div>
            <b>3</b>
            <small>алдаатай асуулт</small>
          </div>
        </div>
        <p className="bz-q">Анги юун дээр алдав</p>
        <div className="bz-bar-row">
          <span translate="no">毕竟 / 居然</span>
          <i style={{ width: "64%" }} />
          <em>18 хүн</em>
        </div>
        <div className="bz-bar-row">
          <span translate="no">逐渐</span>
          <i style={{ width: "32%" }} />
          <em>9 хүн</em>
        </div>
        <p className="bz-note">Хийгээгүй: 4 сурагч</p>
      </Screen>
    ),
  },
  {
    id: "davtlaga",
    title: "Алдсан зүйлээр нь давтлага өг, эсвэл хэвлэ",
    why: "Багш хүний хамгийн их цаг авдаг ажил бол хэн юун дээр сул байгааг олоод тэрэнд нь тохирсон дасгал бэлдэх. Үүнийг нэг товчоор хийнэ.",
    todo: [
      <>
        Дүнгийн хуудсан дээр <b>Алдсан асуултаар давтлага үүсгэх</b> дарна. Алдаа гарсан
        асуултуудаар шинэ дасгал бэлэн болно.
      </>,
      <>
        Түүнийг <b>зөвхөн алдсан сурагчдад</b> эсвэл <b>ангид бүгдэд нь</b> өгч болно.
      </>,
      <>
        Цаасаар шалгалт авах бол <b>Хэвлэх</b> дарна. Ажлын хуудас, хариуны түлхүүр хоёр тусдаа
        хуудсаар гарна.
      </>,
    ],
    screen: (
      <Screen bar="Дүн · Давтлага">
        <div className="bz-card">
          <b>Алдаа гарсан 3 асуулт</b>
          <small>Эдгээрээр шинэ дасгал үүсгэнэ</small>
        </div>
        <div className="bz-btn">
          <Pin n={2} /> Алдсан 18 сурагчид өгөх
        </div>
        <div className="bz-btn bz-btn--ghost">Ангид бүгдэд нь өгөх</div>
        <div className="bz-btn bz-btn--ghost">
          <Pin n={3} /> 🖨 Хэвлэх
        </div>
      </Screen>
    ),
  },
];

const QA: { q: string; a: string }[] = [
  {
    q: "Багш юу харж чадах вэ, юу харахгүй вэ?",
    a: "Зөвхөн өөрийн ангийн оюутнуудын сурлагатай холбоотой зүйлийг харна: даалгавар, хариулт, алдаа, ханз бичсэн тоо, сүүлд орсон өдөр. Өөр багшийн анги, оюутны хувийн мэдээлэл, нууц үг харагдахгүй.",
  },
  {
    q: "Оюутан ямар төлбөр төлөх вэ?",
    a: "МУИС-ийн оюутан оюутны үнэмлэхийн дугаараа оруулаад үнэгүй үзнэ. Дугаарын жагсаалтыг тэнхимээс авч бид өөрсдөө оруулна.",
  },
  {
    q: "Оюутан бүртгэлээ бусадтай хуваалцвал яах вэ?",
    a: "Нэг бүртгэлийг 1 утас, 1 компьютер дээр ашиглана. Багшид энэ хязгаар хамаарахгүй.",
  },
  {
    q: "Аппад ямар номууд байгаа вэ?",
    a: "发展汉语, HSK 标准教程 1–6, шинэ HSK 3.0-ийн номууд. Хичээл бүр монгол тайлбар, үг, дүрэм, дасгалтай. Мөн HSK-ийн жинхэнэ шалгалтууд, сонсгол, ханзны дэвтэр, толь бичиг бий.",
  },
  {
    q: "Оюутан ангиас гарвал, эсвэл буруу хүн орсон бол?",
    a: "Миний ангиуд дотроос тухайн сурагчийг хасаж болно. Хасагдсан сурагч таны тоонд орохгүй, таны дасгалыг харахгүй.",
  },
  {
    q: "Юм болохгүй бол хэнд хэлэх вэ?",
    a: "Аппын доторх «Санал хүсэлт» хэсгээр эсвэл бидэнтэй шууд холбогдоорой. Алдаа гарвал аль болох хурдан засна.",
  },
];

export default function TeacherHandoutPage() {
  return (
    <main className="bs-guide bz">
      <div className="bs-guide-inner">
        <header className="bs-guide-hero">
          <Image
            src="/temee/v3/teach.webp"
            alt="Тэмээ багш Балдан заах саваа барьсан"
            width={160}
            height={160}
            style={{ width: 132, height: 132, objectFit: "contain", margin: "0 auto", display: "block" }}
            priority
          />
          <p className="bs-guide-kicker">Багш нарт · 6 алхам · 10 минут</p>
          <h1 className="bs-guide-title">Ангиа аппад оруулаад даалгавраа шалгуулах заавар</h1>
          <p className="bs-guide-lead">
            Энэ хэсгийг нэг л зорилгоор хийсэн. Нэг багш 5 биш 20, 30 оюутныг зэрэг дагаж, хэн юун дээр
            гацаж байгааг дэвтэр хураалгүйгээр мэддэг болох. Доорх 6 алхмыг дарааллаар нь хийхэд
            анги чинь бэлэн болно.
          </p>
          <nav className="bs-guide-toc" aria-label="Алхмууд">
            {STEPS.map((s, i) => (
              <a key={s.id} href={`#${s.id}`}>
                {i + 1}. {s.title}
              </a>
            ))}
          </nav>
        </header>

        {STEPS.map((s, i) => (
          <section key={s.id} id={s.id} className="bs-guide-section bz-step">
            <h2 className="bs-guide-h2">
              <span className="bz-num">{i + 1}</span>
              {s.title}
            </h2>
            <p className="bs-guide-text">{s.why}</p>
            <div className="bz-cols">
              <ol className="bz-todo">
                {s.todo.map((t, k) => (
                  <li key={k}>
                    <b className="bz-pin">{k + 1}</b>
                    <p>{t}</p>
                  </li>
                ))}
              </ol>
              {s.screen}
            </div>
            {s.tip ? <p className="bs-guide-say">{s.tip}</p> : null}
          </section>
        ))}

        <section className="bs-guide-section">
          <h2 className="bs-guide-h2">Багш нарын түгээмэл асуулт</h2>
          <div className="bs-suulgah-faq">
            {QA.map((f) => (
              <details key={f.q} open>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="bz-end">
          <Link href="/teacher" className="bs-inst-btn bs-inst-btn--link">
            Багшийн хэсэг рүү орох →
          </Link>
          <p className="bs-inst-hint">surtsgaay.buunduu.mn/bagsh-zaavar · Хэвлэх бол хөтчийн «Хэвлэх» (Ctrl+P)</p>
        </div>
      </div>
    </main>
  );
}
