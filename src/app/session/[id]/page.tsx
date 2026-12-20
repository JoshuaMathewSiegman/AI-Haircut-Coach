import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getStyle } from "@/lib/cutmaps";
import type { Analysis, CheckReport } from "@/lib/ai";
import SessionFlow from "@/components/SessionFlow";

export default async function SessionPage({ params }: PageProps<"/session/[id]">) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const [{ data: session }, { data: results }, { data: beforeScan }, { data: profile }] = await Promise.all([
    supabase.from("sessions").select("*").eq("id", id).single(),
    supabase.from("ai_results").select("*").eq("session_id", id).order("created_at", { ascending: false }),
    supabase.from("scans").select("*").eq("session_id", id).eq("kind", "before")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("profiles").select("credits, dominant_hand, tool_mount").eq("id", user.id).single(),
  ]);
  if (!session) notFound();
  const style = getStyle(session.target_style);
  if (!style) notFound();

  const analysis = results?.find((r) => r.kind === "analysis");
  const preview = results?.find((r) => r.kind === "preview");
  const checks = (results ?? []).filter((r) => r.kind === "check")
    .map((r) => ({ id: r.id as string, created_at: r.created_at as string, report: r.result as CheckReport }));

  // Short-lived links to private images (expire after 1 hour).
  const sign = async (path: string) =>
    (await supabase.storage.from("scans").createSignedUrl(path, 3600)).data?.signedUrl ?? null;
  const previewUrl = preview?.image_path ? await sign(preview.image_path) : null;
  const beforeFrames = beforeScan
    ? (await Promise.all((beforeScan.frame_paths as string[]).map(sign))).filter(Boolean) as string[]
    : [];

  return (
    <SessionFlow
      sessionId={id}
      userId={user.id}
      style={style}
      credits={profile?.credits ?? 0}
      hand={profile?.dominant_hand ?? "right"}
      analysis={(analysis?.result as Analysis) ?? null}
      beforeScanId={beforeScan?.id ?? null}
      previewUrl={previewUrl}
      hasPreview={!!preview}
      beforeFrames={beforeFrames}
      checks={checks}
    />
  );
}
