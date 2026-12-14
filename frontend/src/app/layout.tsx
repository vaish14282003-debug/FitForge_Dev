import type { Metadata, Viewport } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// One geometric sans for everything: legible at small sizes for body text and forms, and heavy,
// tightly tracked for headlines and numbers (the sporty look of training apps).
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

// Phone browsers tint their address bar with this, matching the app's dark background.
export const viewport: Viewport = { themeColor: "#111311" };

export const metadata: Metadata = {
  title: { default: "FitForge", template: "%s · FitForge" },
  description: "Training, progress and gym management in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      // The landing page marks <html> before React loads (intro already seen this visit).
      suppressHydrationWarning
      lang="en"
      className={`dark ${geistMono.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
