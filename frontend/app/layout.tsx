import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pearings | Matchmaking Dashboard",
  description: "Match apples and oranges by what each fruit is looking for.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
