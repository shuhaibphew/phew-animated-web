import type { Metadata } from "next";
import "./studio.css";
export const metadata: Metadata = {
  title: "Inside Phew. — The studio visit",
  description:
    "Take a walk through Phew. Interactive’s studio, from the entrance hall to the meeting room.",
  icons: { icon: "/icon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
