"use client";

import { useEffect } from "react";
import { recordCscaVisit } from "@/components/csca/csca-last";

type Props = {
  subject: string;
  href: string;
  title: string;
  conceptId?: string | null;
  nextHref?: string | null;
  nextTitle?: string | null;
};

/** CSCA-ийн хичээл/ойлголтын хуудсанд: «сүүлд энд байсан» гэж тэмдэглэнэ (дэлгэцэд юу ч зурахгүй). */
export function CscaVisit({ subject, href, title, conceptId = null, nextHref = null, nextTitle = null }: Props) {
  useEffect(() => {
    recordCscaVisit({ subject, href, title, conceptId, nextHref, nextTitle });
  }, [subject, href, title, conceptId, nextHref, nextTitle]);
  return null;
}
