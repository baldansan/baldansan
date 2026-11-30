// Админаар нэвтэрсэн хөтчийн console-д ажиллуулна (surtsgaay.buunduu.mn).
// M-шалгалтын (HSK 3.0 загвар) асуулт бүрийг хамгийн ойр xinhsk хичээлд холбож
// mock_test_questions.target_lesson_id-г patch хийнэ.
// Хэрэглээ: await mapHsk30Targets(["M12601","M12602"], {dry:true}) → зөвхөн тооцоо; dry:false → бичнэ.
window.mapHsk30Targets = async function (testIds, { dry = true, minScore = 2 } = {}) {
  const index = await fetch("/_imp/hsk30-vocab-index.json", { cache: "no-store" }).then((r) => r.json());
  const report = {};
  for (const testId of testIds) {
    const level = testId.match(/^M(\d)/)?.[1];
    // Тухайн түвшин + доод түвшний бүх хичээл нэр дэвшинэ (тухайн түвшний хичээл давуу).
    const lessons = {};
    for (let lv = 1; lv <= Number(level); lv++) {
      for (const [lid, words] of Object.entries(index[lv] ?? {})) lessons[lid] = { words, own: lv === Number(level) };
    }
    if (!Object.keys(lessons).length) {
      report[testId] = "түвшин байхгүй";
      continue;
    }
    const rows = await fetch(`/api/admin/mock-tests/export?test=${testId}`).then((r) => r.json());
    if (!Array.isArray(rows)) {
      report[testId] = rows;
      continue;
    }
    const patch = [];
    const unmatched = [];
    for (const q of rows) {
      const optText = Array.isArray(q.options)
        ? q.options.map((o) => (typeof o === "string" ? o : o?.text ?? "")).join(" ")
        : typeof q.options === "object" && q.options
          ? Object.values(q.options).join(" ")
          : "";
      const text = `${q.stem ?? ""} ${optText} ${q.audio_transcript ?? ""}`;
      let best = null;
      let bestScore = 0;
      let second = 0;
      for (const [lid, { words, own }] of Object.entries(lessons)) {
        let score = 0;
        for (const w of words) {
          if (w.length < 2) continue;
          if (text.includes(w)) score += w.length >= 3 ? 2 : 1;
        }
        if (own) score *= 1.25;
        if (score > bestScore) {
          second = bestScore;
          bestScore = score;
          best = lid;
        } else if (score > second) second = score;
      }
      if (best && bestScore >= minScore && (bestScore > second || bestScore >= 4)) patch.push({ q_no: q.q_no, target_lesson_id: best, _score: bestScore, _second: second });
      else unmatched.push(q.q_no);
    }
    report[testId] = { total: rows.length, mapped: patch.length, unmatched };
    if (!dry && patch.length) {
      const res = await fetch("/api/admin/mock-tests/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "patch",
          package: { test_id: testId, questions: patch.map(({ q_no, target_lesson_id }) => ({ q_no, target_lesson_id })) },
        }),
      }).then((r) => r.json());
      report[testId].patch = res;
    }
    report[testId].sample = patch.slice(0, 5);
  }
  return report;
};
