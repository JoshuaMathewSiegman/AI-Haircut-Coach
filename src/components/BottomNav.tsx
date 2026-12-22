"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, BookOpen, Plus, Users, User } from "lucide-react";

// Phone-style tab bar. Hidden on the signed-out landing/login pages and public barber pages.
const TABS = [
  { href: "/dashboard", label: "Home", Icon: Home },
  { href: "/book", label: "Grade book", Icon: BookOpen },
  { href: "/check/new", label: "New check", Icon: Plus, main: true },
  { href: "/barbers", label: "Barbers", Icon: Users },
  { href: "/profile", label: "Profile", Icon: User },
];

export default function BottomNav() {
  const path = usePathname();
  if (path === "/" || path === "/login" || path.startsWith("/b/")) return null;
  return (
    <nav className="bottom-nav fixed inset-x-0 bottom-0 z-40 sm:hidden">
      <div className="mx-auto flex max-w-md items-end justify-around px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2">
        {TABS.map(({ href, label, Icon, main }) => {
          const on = href === "/dashboard" ? path === href : path.startsWith(href);
          return main ? (
            <Link key={href} href={href} aria-label={label}
              className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-amber-400 text-black">
              <Icon size={28} strokeWidth={2.5} />
            </Link>
          ) : (
            <Link key={href} href={href} className={`flex w-16 flex-col items-center gap-0.5 text-[10px] ${on ? "text-amber-300" : "text-neutral-400"}`}>
              <Icon size={22} strokeWidth={on ? 2.4 : 1.8} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
