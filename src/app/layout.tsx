import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TrendPix AI — @hyderabad.ai",
  description: "AI photo/video editing trend dashboard for Indian users. Trends, drafts, prompts and external AI ideas for @hyderabad.ai.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
