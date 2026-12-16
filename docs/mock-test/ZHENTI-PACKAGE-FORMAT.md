# Жинхэнэ шалгалт (真题) багцын формат

Импорт: `/admin/import/mock-test` (zip). Шаардлага: migration `080_mock_tests_admin_write.sql`.

```
H41329.zip
├── H41329.json
├── audio/H41329.mp3          (сонсголын бүтэн бичлэг, 32–40 kbps mono)
└── images/q06_A.png …        (асуулт/сонголтын зураг)
```

`H41329.json`:
```json
{
  "test_id": "H41329",
  "hsk_level": 4,
  "title": "HSK 4 — H41329 (жинхэнэ шалгалт)",
  "total_questions": 100,
  "time_limit_min": 105,
  "has_writing": true,
  "sections": [
    { "skill": "listening", "time_min": 30, "audio_url": "audio/H41329.mp3",
      "parts": [ { "part": 1, "range": [1, 10], "q_type": "judge", "desc": "★ өгүүлбэр зөв/буруу" } ] },
    { "skill": "reading", "time_min": 40, "parts": [ … ] },
    { "skill": "writing", "time_min": 25, "parts": [ … ] }
  ],
  "questions": [
    {
      "skill": "listening", "part": 1, "q_no": 1, "q_type": "judge",
      "stem": "★ 他今天很忙。",
      "options": null,
      "correct_answer": "√",
      "image_url": null,
      "needs_image": false,
      "tags": ["sk.listening.judge"],
      "explanation_mn": "Бичлэгт … гэж хэлсэн тул ★ өгүүлбэр зөв.",
      "audio_start_sec": 61.2, "audio_end_sec": 75.9,
      "audio_transcript": "男：…\n女：…",
      "tutor_note": {
        "transcript": [{ "zh": "男：…", "pinyin": "…", "mn": "…" }],
        "key": "…", "keyMn": "…",
        "why": "ЗААВАЛ — яагаад зөв",
        "wrong": { "A": "…", "B": "…" },
        "trap": "…", "tip": "…",
        "words": [{ "zh": "…", "pinyin": "…", "mn": "…" }]
      }
    }
  ]
}
```

- `q_type`: judge | choice | match | fill_match | fill_word | fill_char | complete | essay | summary | error_find.
- Сонголттой асуулт: `options: [{key:"A", text:"…"}]` эсвэл зурагтай `{key:"A", text:"", image_url:"images/p03_i1.png"}`.
- `correct_answer`: сонголтын key (A/B/…), judge-д `√`/`×`, complete-д бүтэн өгүүлбэр.
- Сонсголын асуулт бүрт `audio_start_sec`/`audio_end_sec` (бүтэн бичлэг дотор) — апп тэр хэсгийг тоглуулна.
- Монгол тайлбарт ө/ү заавал зөв; орос галиг хориотой.
- Patch горим: `{"test_id":"H41327","questions":[{"q_no":42,"explanation_mn":"…"}]}` — зөвхөн өгсөн талбар солигдоно.

## TOPIK (солонгос) багц

Ижил формат, ялгаа нь:

- `test_id`: `K1xxxx` = TOPIK I, `K2xxxx` = TOPIK II, xxxx = шалгалтын дугаар (K10102 = TOPIK I 102-р). Толгойд `language: "ko"` (ID-ээс ч автоматаар танина).
- Сонголтын `key` = `①②③④` (яг энэ тэмдэгтүүд), `correct_answer` = key.
- TOPIK I: 듣기 1–30, 읽기 31–70 (оноо 2/3/4 холимог, нийт 100+100). TOPIK II: 듣기 1–50, 쓰기 51–54 (`q_type: "essay"`, `autograde: "manual"`, оноо 10/10/30/50, `correct_answer` = 모범 답안), 읽기 q_no 55–104 (эх дэвтрийн 1–50). Зохиогчийн эрхээр нуусан (저작권 비공개) эх бичвэртэй асуултыг багцад оруулдаггүй.
- Сонсгол: `audio/listening.mp3` (бүтэн), асуулт бүрт `audio_start_sec/end_sec`. Хос асуулт (21–22 г.м.) нэг бичлэгтэй — хоёр дахь асуултын cue эхнийхээс эхэлнэ.
- `tutor_note.transcript[].zh` талбарт солонгос эх (pinyin хоосон), `words[].zh` = солонгос үг.
- Бичих даалгаврын AI дүгнэлт: `/api/mock-test/grade-writing` TOPIK II 51–54-ийн шалгуураар (TOPIK-ийн 쓰기 채점 기준) солонгос/монголоор дүгнэнэ.
- Үр дүн: хэсэг бүр ×100, TOPIK I 80→1급, 140→2급; TOPIK II 120→3급, 150→4급, 190→5급, 230→6급 (`lib/mock-test/test-lang.ts`).
- Бүтээх pipeline: `scripts/topik/` (prep → RUN-ONE agent → check → blind → transcribe/align → build_topik → validator). Дэлгэрэнгүй `docs/mock-test/TOPIK-HANDOFF-2026-12-17.md`.
