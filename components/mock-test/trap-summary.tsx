"use client";

import Link from "next/link";
import { temeePoseSrc } from "@/lib/temee/poses";
import type { TrapSummaryRow } from "@/lib/mock-test/trap-types";

/** «Зангын дүгнэлт» — буруу хариулсан асуултууд ямар төрлийн занганд орсныг Тэмээ багш хэлнэ. */
export function TrapSummary({ rows }: { rows: TrapSummaryRow[] }) {
  if (rows.length === 0) return null;
  const top = rows[0];
  return (
    <section className="bs-tn-trapsum">
      <div className="bs-tn-say">
        {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
        <img src={temeePoseSrc("teach", "sm")} alt="" className="bs-tn-say-img" />
        <p className="bs-tn-say-bubble">
          Чи «{top.label}» занганд хамгийн их орлоо ({top.count} удаа). {top.advice}
        </p>
      </div>
      <p className="bs-tn-trapsum-title">Аль занганд хэдэн удаа орсон бэ</p>
      {rows.map((row, index) => (
        <div key={row.type}>
          <p className="bs-tn-trapsum-row">
            <span>🪤 {row.label}</span>
            <span className="bs-tn-trapsum-count">{row.count} удаа</span>
          </p>
          {index > 0 ? <p className="bs-tn-trapsum-advice">{row.advice}</p> : null}
        </div>
      ))}
      <Link href="/review/traps" className="bs-tn-trapsum-more">
        Бүх тестийн зангын зургаа харах →
      </Link>
    </section>
  );
}
