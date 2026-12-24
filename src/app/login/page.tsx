import Link from "next/link";
import SignInButton from "@/components/SignInButton";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  const where = next.startsWith("/book") ? "see your grade book" : next.startsWith("/profile") ? "set up your profile"
    : next.startsWith("/clients") ? "see your clients" : next.startsWith("/check") ? "check a haircut" : "get started";
  return (
    <div className="mx-auto max-w-sm space-y-6 py-16 text-center">
      <h1 className="text-2xl font-bold">Sign in to {where}</h1>
      <p className="text-neutral-400">Your checks and photos are private to your account.</p>
      <SignInButton next={next} />
      {sp.error && <p className="text-sm text-red-400">Sign-in didn&apos;t finish. Try again.</p>}
      <p className="text-sm text-neutral-300">Not ready yet? <Link href="/sample" className="text-amber-400 underline">View a sample report</Link> · <Link href="/" className="underline">Back to the homepage</Link></p>
    </div>
  );
}
