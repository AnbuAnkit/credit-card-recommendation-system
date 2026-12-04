import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MaroPaisa — find a card that fits",
  description: "Explore credit card options from a synthetic sample dataset.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
