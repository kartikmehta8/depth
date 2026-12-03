/**
 * @file Root layout for the placeholder shell.
 */

import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Depth",
  description: "Exit cost and manipulation cost for long-tail Solana tokens.",
};

/**
 * Wraps every page in the document shell.
 *
 * @param props.children The active route.
 * @returns The HTML document.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
