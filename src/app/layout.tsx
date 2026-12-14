import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AlertsProvider } from "../features/alerts";
import { MemberProvider } from "../features/member/member-provider";
export const metadata: Metadata = {
  title: "Nomi — Market terminal",
  description:
    "TradingView market screeners with an independent, manually curated Nomi Watcher.",
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MemberProvider>
          <AlertsProvider>{children}</AlertsProvider>
        </MemberProvider>
      </body>
    </html>
  );
}
