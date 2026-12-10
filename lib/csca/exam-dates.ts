import manifest from "@/content/csca/manifest.json";

/** CSCA шалгалтын өдрүүд (YYYY-MM-DD). Нүүр хуудсанд — хичээлийн агуулгыг (lib/csca/load) татахгүйгээр. */
export function cscaExamDateList(): string[] {
  return manifest.examDates;
}
