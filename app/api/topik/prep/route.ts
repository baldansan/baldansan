import { NextResponse } from "next/server";
import { loadPrepData } from "@/lib/topik/prep-server";

export const dynamic = "force-dynamic";

/** «TOPIK-т бэлдэх»: нэвтэрсэн сурагчийн гүйцэтгэл, шат, хэрэгтэй хичээлүүд. */
export async function GET() {
  const data = await loadPrepData();
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
