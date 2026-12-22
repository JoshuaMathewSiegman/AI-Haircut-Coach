import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Haircut Coach",
  description: "AI quality checks for fades, box-ups, line-ups and scissor work.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0b0c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="app-header">
          <nav className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <Link href="/" className="font-semibold tracking-tight">
              <span className="text-amber-400">✂</span> <span className="text-gradient">AI Haircut Coach</span>
            </Link>
            <div className="flex gap-3 text-sm text-neutral-300 sm:gap-4">
              <Link href="/book" className="hover:text-white">Grade book</Link>
              <Link href="/barbers" className="hover:text-white">Barbers</Link>
              <Link href="/profile" className="hover:text-white">Profile</Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 py-6 text-xs text-neutral-500">
          AI feedback is guidance, not a guarantee.
          Scan photos are private to your account and can be deleted anytime.
        </footer>
      </body>
    </html>
  );
}
