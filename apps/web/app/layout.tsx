import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Findora — Find what was lost",
  description: "An AI-assisted community lost-and-found network."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
