import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Haircut Coach",
  description: "Cut your own hair with a live AI coach and the Siggy Fades finger shear.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0b0c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="border-b border-neutral-800">
          <nav className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <Link href="/" className="font-semibold tracking-tight">
              <span className="text-amber-400">✂</span> AI Haircut Coach
            </Link>
            <Link href="/dashboard" className="text-sm text-neutral-300 hover:text-white">
              My cuts
            </Link>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 py-6 text-xs text-neutral-500">
          AI guidance is advice, not a guarantee. Cut slowly, keep blades away from ears and eyes.
          Scan photos are private to your account and can be deleted anytime.
        </footer>
      </body>
    </html>
  );
}
