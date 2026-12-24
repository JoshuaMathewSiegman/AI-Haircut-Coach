import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/inter";
import "@fontsource-variable/sora";
import "./globals.css";
import Logo from "@/components/Logo";
import BottomNav from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "AI Haircut Coach",
  description: "AI quality checks for fades, box-ups, line-ups and scissor work.",
  appleWebApp: { capable: true, title: "Haircut Coach", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#07070a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <div className="ambient" aria-hidden><span className="a1" /><span className="a2" /><span className="a3" /><span className="a4" /></div>
        <header className="app-header pt-[env(safe-area-inset-top)]">
          <nav className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <Link href="/dashboard" className="flex items-center gap-2 font-display font-semibold tracking-tight">
              <Logo size={30} />
              <span className="text-gradient text-lg">AI Haircut Coach</span>
            </Link>
            <div className="hidden gap-4 text-sm text-neutral-300 sm:flex">
              <Link href="/book" className="hover:text-white">Grade book</Link>
              <Link href="/barbers" className="hover:text-white">Barbers</Link>
              <Link href="/profile" className="hover:text-white">Profile</Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 pb-28 sm:pb-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 pb-28 pt-2 text-xs text-neutral-400 sm:pb-6">
          AI feedback is guidance, not a guarantee. Scan photos are private to your account and can be deleted
          anytime; only a cut you choose to publish shows on your public page. <Link href="/privacy" className="underline hover:text-white">Privacy</Link>
        </footer>
        <BottomNav />
      </body>
    </html>
  );
}
