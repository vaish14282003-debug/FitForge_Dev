import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Outfit } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Body text, forms and labels: Inter, designed for screens, easy on the eyes at small sizes.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Headlines and big numbers: Outfit, a clean, athletic geometric face, bold and wide like a
// scoreboard.
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

// Phone browsers tint their address bar with this, matching the app's dark background.
export const viewport: Viewport = { themeColor: "#0a0b09" };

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
      className={`dark ${geistMono.variable} ${inter.variable} ${outfit.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
