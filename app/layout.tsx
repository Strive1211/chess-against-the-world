import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const slicerHeading = localFont({
  src: "./fonts/rcl-slicer-demo.ttf",
  variable: "--font-rcl-slicer",
  display: "swap",
  weight: "400",
});

export const metadata: Metadata = {
  title: "Chess Against the World",
  description: "Challenge the collective intelligence of millions of chess players.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${slicerHeading.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}


