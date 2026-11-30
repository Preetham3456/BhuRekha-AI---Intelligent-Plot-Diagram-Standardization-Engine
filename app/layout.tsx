import type { Metadata, Viewport } from "next";
import { Geist_Mono, Libre_Baskerville, Plus_Jakarta_Sans } from "next/font/google";
import SiteHeader from "./ui/SiteHeader";
import SiteFooter from "./ui/SiteFooter";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-source",
  subsets: ["latin"],
});

const display = Libre_Baskerville({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "BhuRekha AI | From Sketch to Structure",
    template: "%s | BhuRekha AI",
  },
  description:
    "AI-powered architectural plot diagrams — from sketch to structure. Upload a deed or sketch, review every measurement with AI assistance, then export SVG, PNG, and CAD DXF files.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#163A2E",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${display.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <div className="site-shell">
          <SiteHeader />
          <div className="site-main">{children}</div>
          <SiteFooter />
        </div>
      </body>
    </html>
  );
}
