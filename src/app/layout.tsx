import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

// App font. To try another (e.g. Outfit or Public_Sans from next/font/google), swap it here only.
const appFont = Manrope({
  variable: "--font-app",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LifeFriction — Focus on Progress, Not Perfection",
  description:
    "An AI-powered behavioral coach that understands student friction, predicts productivity risks and offers personalized support.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${appFont.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>{children}</body>
    </html>
  );
}
