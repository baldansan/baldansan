import Link from "next/link";
import { ReviewSubScreen } from "@/components/review/review-sub-screen";
import { fetchTrapMap } from "@/lib/mock-test/trap-map";
import { temeePoseSrc } from "@/lib/temee/poses";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Миний зангын зураг — Бөөндөө Сурцгаая",
};

/** «Миний зангын зураг» — бүх HSK тестийн турш аль занганд хамгийн их орж байгааг харуулна. */
export default async function TrapMapPage() {
  const map = await fetchTrapMap();
  const top = map.rows[0];
  const max = top?.count ?? 1;

  return (
    <ReviewSubScreen>
      <div className="bs-trapmap">
        <h1 className="bs-trapmap-title">Миний зангын зураг</h1>
        <p className="bs-trapmap-lead">
          HSK тестэд буруу хариулсан асуултуудаа зангын төрлөөр нь харна. Асуултыг дахин зөв бодвол эндээс хасагдана.
        </p>

        <div className="bs-tn-say">
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src={temeePoseSrc(top ? "teach" : "thumbsup", "sm")} alt="" className="bs-tn-say-img" />
          <p className="bs-tn-say-bubble">
            {!map.signedIn
              ? "Зангын зургаа харахын тулд эхлээд нэвтрээрэй."
              : top
                ? `Чи «${top.label}» занганд хамгийн их орж байна (${top.count} асуулт). ${top.advice}`
                : map.fixedCount > 0
                  ? `Одоо буруу үлдсэн асуулт алга. Өмнө алдсан ${map.fixedCount} асуултаа бүгдийг зөв бодсон байна!`
                  : "Одоохондоо буруу хариулсан асуулт алга. HSK тестээс нэг хэсэг бодоод эргээд ирээрэй."}
          </p>
        </div>

        {map.score ? (
          <section className="bs-trapmap-card">
            <div className="bs-trapmap-head">
              <span className="bs-trapmap-name">📊 Оноо таамаглал · HSK {map.score.level === 7 ? "7–9" : map.score.level}</span>
            </div>
            {map.score.parts.map((part) => (
              <div key={part.skill} className="bs-trapmap-score">
                <div className="bs-trapmap-score-row">
                  <span>{part.label}</span>
                  <b>{part.score != null ? `≈ ${part.score} / 100` : "өгөгдөл дутуу"}</b>
                </div>
                <div className="bs-trapmap-bar" aria-hidden>
                  <span style={{ width: `${part.score ?? 0}%` }} />
                </div>
                <p className="bs-trapmap-score-sub">
                  {part.score != null
                    ? `${part.answered} асуултаас ${part.correct} зөв`
                    : `${part.answered} асуулт бодсон. Таамаглахад дор хаяж 15 хэрэгтэй.`}
                </p>
              </div>
            ))}
            <p className="bs-trapmap-advice">
              Энэ бол бодсон асуултуудын чинь зөв хариултын хувь. Жинхэнэ оноо биш, ойролцоо баримжаа. Бичих хэсэг
              ороогүй.
            </p>
          </section>
        ) : null}

        {map.rows.length > 0 ? (
          <p className="bs-trapmap-stat">
            Одоо буруу байгаа: <b>{map.wrongCount}</b> асуулт
            {map.untypedCount > 0 ? <> (үүнээс {map.untypedCount} нь зангын төрөлгүй)</> : null}
            {map.fixedCount > 0 ? (
              <>
                {" "}
                · Засаж чадсан: <b>{map.fixedCount}</b>
              </>
            ) : null}
          </p>
        ) : null}

        {map.rows.map((row) => (
          <section key={row.type} className="bs-trapmap-card">
            <div className="bs-trapmap-head">
              <span className="bs-trapmap-name">🪤 {row.label}</span>
              <span className="bs-tn-trapsum-count">{row.count} асуулт</span>
            </div>
            <div className="bs-trapmap-bar" aria-hidden>
              <span style={{ width: `${Math.max(6, Math.round((row.count / max) * 100))}%` }} />
            </div>
            <p className="bs-trapmap-advice">{row.advice}</p>
            <p className="bs-trapmap-again">Жинхэнэ асуултуудаа дахин бод:</p>
            <div className="bs-trapmap-links">
              {row.tests.slice(0, 4).map((item) => (
                <Link
                  key={item.testId}
                  href={`/review/practice/${item.testId}?q=${item.qNos.slice(0, 15).join(",")}`}
                  className="bs-trapmap-link"
                >
                  <span translate="no">{item.testId}</span> · {item.qNos.length} асуулт →
                </Link>
              ))}
            </div>
          </section>
        ))}

        {map.signedIn ? (
          <Link href="/review/tests" className="bs-trapmap-cta">
            HSK тест рүү очих →
          </Link>
        ) : (
          <Link href="/login" className="bs-trapmap-cta">
            Нэвтрэх →
          </Link>
        )}
      </div>
    </ReviewSubScreen>
  );
}
