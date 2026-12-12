import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { APP_FULL_NAME, APP_NAME } from "@/lib/constants/app";
import "./globals.css";

// Fonts are self-hosted (SIL OFL, see src/app/fonts) so builds never depend on Google Fonts.
const inter = localFont({
  src: "./fonts/Inter-Variable.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const jakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: `${APP_NAME} · ${APP_FULL_NAME}`, template: `%s · ${APP_NAME}` },
  description:
    "Manage courses, marks, grades and results for students, teachers and administrators.",
};

export const viewport: Viewport = {
  themeColor: "#0b1120",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body>{children}</body>
    </html>
  );
}
