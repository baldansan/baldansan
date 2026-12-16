"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "bs:ko:start";

const OPTIONS = [
  { href: "/hangul/1", icon: "🌱", title: "Мэдэгдэхүүн байхгүй", sub: "Эхнээс нь, хангыл үсгээс эхэлнэ" },
  { href: "/korean/1/1", icon: "🔤", title: "Үсэг уншиж чадна", sub: "1-р номын эхний хичээлээс" },
  { href: "/korean/tuvshin", icon: "📚", title: "Мэдлэгтэй — түвшнээ тогтооно", sub: "20 асуулт · 5 минут · аль хичээлээс эхлэхийг хэлж өгнө" },
  { href: "/korean/topik", icon: "🎯", title: "TOPIK-д бэлдэж байна", sub: "Жинхэнэ шалгалтын асуултаар шууд ажиллана" },
];

/**
 * Солонгос хэлийг анх сонгосон хүнд нэг удаа гарах эхлэх тохиргоо — хятад талын StartWizard-тай адил үүрэгтэй.
 * `fresh` = ямар ч явц, түвшин тогтоосон дүн байхгүй. Сонгосон, эсвэл хаасан бол дахин гарахгүй.
 */
export function KoreanStart({ fresh }: { fresh: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!fresh) return;
    try {
      if (!window.localStorage.getItem(KEY)) setOpen(true);
    } catch {
      /* ignore */
    }
  }, [fresh]);
  const remember = (value: string) => {
    try {
      window.localStorage.setItem(KEY, value);
    } catch {
      /* ignore */
    }
  };
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-[var(--app-bg)]">
      <div className="mx-auto flex min-h-full w-full max-w-[520px] flex-col px-5 pb-8 pt-10">
        <div className="mb-4 flex items-center gap-3">
          <Image src="/temee/v3/wave.webp" alt="" width={84} height={84} className="h-[84px] w-[84px] object-contain" />
          <div>
            <h1 className="text-[22px] font-black leading-tight text-[var(--app-text)]">Сайн уу! Солонгос хэлний мэдлэг чинь хэр вэ?</h1>
            <p className="mt-1 text-sm text-[var(--app-muted)]">Өөрөө сонго — чамд тохирсон газраас эхлүүлнэ.</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {OPTIONS.map((option) => (
            <Link
              key={option.href}
              href={option.href}
              onClick={() => remember(option.href)}
              className="flex w-full items-center gap-3 rounded-[20px] border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-left shadow-[var(--app-shadow)] transition-transform active:scale-[0.985]"
            >
              <span className="text-3xl" aria-hidden>
                {option.icon}
              </span>
              <span className="flex-1">
                <span className="block text-base font-extrabold text-[var(--app-text)]">{option.title}</span>
                <span className="block text-sm text-[var(--app-muted)]">{option.sub}</span>
              </span>
              <span className="text-[var(--app-muted)]">›</span>
            </Link>
          ))}
        </div>
        <button
          type="button"
          className="mt-5 self-center text-sm font-semibold text-[var(--app-muted)] underline"
          onClick={() => {
            remember("later");
            setOpen(false);
          }}
        >
          Дараа сонгоно
        </button>
      </div>
    </div>
  );
}
