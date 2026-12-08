// CSCA хичээлийн JSON шалгалт: taught → дэлгэцийн id, answer индекс, давхардсан id.
import fs from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "content/csca");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
let errors = 0;
const err = (m) => { console.error("✗", m); errors++; };

for (const subj of manifest.subjects) {
  for (const id of [...subj.lessons, ...(subj.bank ?? [])]) {
    const file = path.join(root, subj.id, `${id}.json`);
    if (!fs.existsSync(file)) { err(`${subj.id}/${id}: файл алга`); continue; }
    const L = JSON.parse(fs.readFileSync(file, "utf8"));
    if (L.id !== id || L.subject !== subj.id) err(`${id}: id/subject зөрүүтэй`);
    const screens = new Set();
    for (const part of L.teach.parts) for (const s of part.screens) {
      if (screens.has(s.id)) err(`${id}: дэлгэц ${s.id} давхардсан`);
      screens.add(s.id);
      if (!s.say?.length) err(`${id}/${s.id}: say хоосон`);
      for (const c of [s.check, ...(s.checks ?? [])].filter(Boolean)) {
        if (c.answer < 0 || c.answer >= c.options.length) err(`${id}/${s.id}: check.answer муж`);
      }
    }
    const rids = new Set();
    for (const r of L.reader) {
      if (rids.has(r.id)) err(`${id}: reader ${r.id} давхардсан`);
      rids.add(r.id);
      if (r.answer < 0 || r.answer >= r.options.length) err(`${id}/${r.id}: answer муж`);
      if (r.ask.answer < 0 || r.ask.answer >= r.ask.options.length) err(`${id}/${r.id}: ask.answer муж`);
      if (new Set(r.options).size !== r.options.length) err(`${id}/${r.id}: сонголт давхардсан`);
      if (!L.bank && !r.taught?.length) err(`${id}/${r.id}: taught хоосон`);
      for (const t of r.taught ?? []) if (!screens.has(t)) err(`${id}/${r.id}: taught «${t}» дэлгэц алга`);
      if (r.trap && (r.trap.option === r.answer || r.trap.option >= r.options.length)) err(`${id}/${r.id}: trap.option буруу`);
      const used = L.terms.filter((t) => r.q_zh.includes(t.zh)).length;
      if (!L.bank && used === 0) err(`${id}/${r.id}: асуултад нэг ч нэр томьёо олдсонгүй`);
    }
    console.log(`✓ ${subj.id}/${id}: ${screens.size} дэлгэц, ${L.terms.length} үг, ${L.reader.length} асуулт`);
  }
}
if (errors) { console.error(`${errors} алдаа`); process.exit(1); }
