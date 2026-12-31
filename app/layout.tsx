import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Our 2027 — A year lived intentionally",
  description: "A private space for your goals, reflections and life together.",
  applicationName: "Our 2027",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Our 2027" }
};
export const viewport: Viewport = { themeColor: "#f7f7f5", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-NZ"><body>{children}</body></html>;
}
