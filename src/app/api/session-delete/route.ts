import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// POST { sessionId } → deletes a haircut session and every photo of it.
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { sessionId } = await req.json();

  const { data: session } = await supabase.from("sessions").select("id, public_cover").eq("id", sessionId).single();
  if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const admin = createAdminClient();
  const folder = `${user.id}/${sessionId}`;
  const { data: files } = await admin.storage.from("scans").list(folder, { limit: 1000 });
  if (files?.length) await admin.storage.from("scans").remove(files.map((f) => `${folder}/${f.name}`));
  if (session.public_cover) await admin.storage.from("showcase").remove([session.public_cover]);
  await supabase.from("sessions").delete().eq("id", sessionId);
  return NextResponse.json({ ok: true });
}
