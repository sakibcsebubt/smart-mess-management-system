import type { Metadata, Viewport } from "next";
import { Anek_Bangla } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

// One family for English and Bangla, because names are written in both.
const anek = Anek_Bangla({ subsets: ["latin", "bengali"], variable: "--font-anek" });

export const metadata: Metadata = {
  title: { default: "Smart Mess", template: "%s | Smart Mess" },
  description: "Meals, bazar, rent and monthly settlement for your mess.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1f5f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1714" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={anek.variable}>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
