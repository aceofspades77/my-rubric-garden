import { supabase } from "@/integrations/supabase/client";

/**
 * Is the signed-in person the one this app belongs to? The address stands in the database only (public.is_allowed_owner
 * and the sign-up trigger), so it is not in the public code of the site. Every row and file rule asks the same function.
 */
export async function isOwner(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_allowed_owner");
  if (error)
    throw new Error("Your sign-in could not be checked. Check your connection and try again.");
  return data === true;
}
