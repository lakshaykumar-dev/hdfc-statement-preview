import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "HDFC Statement Preview — Day-Wise Credit & Debit Analyzer",
  description:
    "100% private, offline-ready web app & PWA to preview HDFC Bank .txt statements and analyze day-wise spent, credit, debit, and closing balances.",
  applicationName: "HDFC Statement Preview",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "HDFC Preview",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b192c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f6f7f9] text-slate-900 font-sans selection:bg-blue-100 selection:text-slate-900">
        {children}
      </body>
    </html>
  );
}
