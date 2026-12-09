import { INTRO_SLIDES, INTRO_THANKS } from "./intro-slides";

/** /tanilts хуудас: слайдуудыг доош гүйлгэх байдлаар бүгдийг нь харуулна. */
export function IntroContent() {
  return (
    <div className="bs-intro">
      {INTRO_SLIDES.map((s, i) => (
        <section key={s.img} className="bs-intro-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.img} alt="" width={1024} height={688} loading={i === 0 ? "eager" : "lazy"} className="bs-intro-img" />
          <p className="bs-deck-kicker">{s.kicker}</p>
          <h2 className={s.quote ? "bs-deck-title bs-deck-title--quote" : "bs-deck-title"}>{s.quote ? `«${s.title}»` : s.title}</h2>
          <p className="bs-deck-text">{s.text}</p>
          {s.chips ? (
            <p className="bs-deck-chips">
              {s.chips.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </p>
          ) : null}
        </section>
      ))}
      <p className="bs-deck-thanks">{INTRO_THANKS}</p>
    </div>
  );
}
