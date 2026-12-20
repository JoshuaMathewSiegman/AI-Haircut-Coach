import "server-only";
import { createClient } from "@supabase/supabase-js";

// Admin client with the service-role key. Server-only: used for the two things
// users must never do themselves — adding credits after a payment and spending
// a credit / saving AI results.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}
