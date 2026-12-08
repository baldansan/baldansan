import Link from "next/link";

export type ConceptIndex = { subject: string; titles: Record<string, string> };

/** Буруу хариулсан асуултын доор: «Ойлголт руу →» чипүүд. */
export function ConceptChips({ ids, index, label = "Энэ асуултын ойлголт:" }: { ids?: string[]; index?: ConceptIndex; label?: string }) {
  if (!ids?.length || !index) return null;
  const list = ids.filter((id) => index.titles[id]);
  if (!list.length) return null;
  return (
    <p className="csca-concept-chips">
      <span>{label}</span>
      {list.map((id) => (
        <Link key={id} href={`/csca/${index.subject}/c/${id}`} className="csca-chip csca-chip--mini">
          {index.titles[id]} →
        </Link>
      ))}
    </p>
  );
}
