const AVATAR_GRADIENTS = [
  "linear-gradient(135deg,#FF8FB5,#D6336C)",
  "linear-gradient(135deg,#7CC4FF,#3B82F6)",
  "linear-gradient(135deg,#5FE0B0,#12A56F)",
  "linear-gradient(135deg,#FFD166,#F2A900)",
  "linear-gradient(135deg,#B49BFF,#7C4DDB)",
  "linear-gradient(135deg,#FFA47A,#E0663B)",
];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** Нэрийн эхний үсэгтэй дугуй дүрс; өнгө нь хэрэглэгч бүрд тогтмол. */
export function RankAvatar({ id, name, className }: { id: string; name: string; className?: string }) {
  const letter = (name.trim()[0] ?? "С").toUpperCase();
  return (
    <span
      className={className}
      style={{ background: AVATAR_GRADIENTS[hash(id) % AVATAR_GRADIENTS.length] }}
      aria-hidden
    >
      {letter}
    </span>
  );
}

export function formatPoints(points: number): string {
  return Math.round(points).toLocaleString("en-US");
}

/** Эхний 10-т ороход дутуу оноо. 10-т орсон, эсвэл 10 хүн хүрээгүй бол 0. */
export function gapToTopTen(rows: { rank: number; points: number; isMe: boolean }[]): number {
  const me = rows.find((row) => row.isMe);
  const top = rows.filter((row) => !row.isMe || row.rank <= 10).filter((row) => row.rank <= 10);
  if (top.length < 10) return 0;
  const tenth = top[top.length - 1]!;
  const mine = me?.points ?? 0;
  if (me && me.rank <= 10) return 0;
  return Math.max(tenth.points - mine + 1, 1);
}
