import { researchPath } from "../../../features/research/short-link";
import { socialPreview } from "../../../features/research/share-text";
import { appURL } from "../../../server/member/supabase";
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
  const { rows, id } = await read(props);
  const post = rows?.[0];
  const preview = socialPreview(post?.title ?? "", post?.summary ?? "");
  const url =
    (process.env.APP_URL ? appURL() : "http://localhost:3000") +
    "/research/" +
    id;
  const image = url + "/card";
  return post
    ? {
        title: post.title + " · Nomi Research",
        description: preview.openGraph.description,
        alternates: { canonical: url },
        openGraph: {
          type: "article",
          url,
          siteName: "Nomi Research",
          ...preview.openGraph,
          publishedTime: post.published_at,
          images: [{ url: image, width: 1200, height: 630, alt: post.title }],
        },
        twitter: {
          card: "summary_large_image",
          ...preview.twitter,
          images: [image],
        },
      }
    : { title: "Research · Nomi", robots: { index: false } };
}
export default async function Page(props: Props) {
  const { id, rows } = await read(props);
  return (
    <PublicArticle
      url={
        (process.env.APP_URL ? appURL() : "http://localhost:3000") +
        researchPath(id)
      }
      id={id}
      post={rows?.[0]}
      unavailable={!rows}
    />
  );
}
