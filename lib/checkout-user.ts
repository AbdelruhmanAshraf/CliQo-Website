import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export const getCheckoutUser = cache(async () => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
  const supabase = await createClient();
  const [{ data: { user }, error }, { data: auth }] = await Promise.all([supabase.auth.getUser(), supabase.auth.getClaims()]);
  return !error && user?.email_confirmed_at && user.email ? { id: user.id, email: user.email, aal: auth?.claims?.aal } : null;
});
