import { guardPage } from "@/lib/admin/page-guard";
import IntelligenceClient from "./intelligence-client";

export const metadata = { title: "Commerce Intelligence" };

export default async function IntelligencePage() {
  await guardPage("reports:read");
  return <IntelligenceClient />;
}
