import { redirect } from "next/navigation";
import { Landing } from "../features/workspace/landing";
export const metadata = {
  title: "Nomi — Market research and monitoring",
  description:
    "Follow markets, explore public research and build a personal Watcher with Nomi.",
};
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  if (view === "watcher" || view === "screener" || view === "overview")
    redirect("/overview?view=" + view);
  return <Landing />;
}
