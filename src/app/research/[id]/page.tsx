import { notFound } from "next/navigation";
import { previews } from "../../../server/member/previews";
import { PublicArticle } from "../../../features/research/public-hub";
type Props = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";
async function read({ params }: Props) {
  const { id } = await params;
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) notFound();
  return { id, rows: await previews(id) };
}
export async function generateMetadata(props: Props) {
  const post = (await read(props)).rows?.[0];
  return post
    ? {
        title: post.title + " · Nomi Research",
        description: post.summary.slice(0, 190),
      }
    : { title: "Research · Nomi", robots: { index: false } };
}
export default async function Page(props: Props) {
  const { id, rows } = await read(props);
  return <PublicArticle id={id} post={rows?.[0]} unavailable={!rows} />;
}
