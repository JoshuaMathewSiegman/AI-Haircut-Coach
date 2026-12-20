import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Download scan frames from private Storage (as the signed-in user, so RLS applies)
// and turn them into data URLs the OpenAI vision model can read.
export async function loadFrames(supabase: SupabaseClient, paths: string[]) {
  const urls: string[] = [];
  for (const path of paths) {
    const { data, error } = await supabase.storage.from("scans").download(path);
    if (error || !data) continue;
    const b64 = Buffer.from(await data.arrayBuffer()).toString("base64");
    urls.push(`data:image/jpeg;base64,${b64}`);
  }
  return urls;
}
