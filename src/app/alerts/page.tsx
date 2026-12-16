import { redirect } from "next/navigation";

// Keep old bookmarks working without a separate inbox page.
export default function Page() {
  redirect("/overview?alerts=1");
}
