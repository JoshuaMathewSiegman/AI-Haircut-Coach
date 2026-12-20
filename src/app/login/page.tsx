import SignInButton from "@/components/SignInButton";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  return (
    <div className="mx-auto max-w-sm space-y-6 py-16 text-center">
      <h1 className="text-2xl font-bold">Sign in to start cutting</h1>
      <p className="text-neutral-400">Your scans, cut maps and AI checks are saved to your account.</p>
      <SignInButton next={next} />
      {sp.error && <p className="text-sm text-red-400">Sign-in didn&apos;t finish. Try again.</p>}
    </div>
  );
}
