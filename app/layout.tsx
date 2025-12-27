import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Voice Guide",
  description: "A calm voice-first assistant to help you think clearly.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
