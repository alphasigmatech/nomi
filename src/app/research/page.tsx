import { redirect } from "next/navigation";
import { previews } from "../../server/member/previews";
import { PublicHub } from "../../features/research/public-hub";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Research Hub · Nomi",
  description: "Market commentary and instrument outlooks from Nomi Research.",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  if (id && /^[a-f0-9-]{36}$/i.test(id)) redirect("/research/library?id=" + id);
  return <PublicHub posts={await previews()} />;
}
