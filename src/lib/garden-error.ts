import { supabase } from "@/integrations/supabase/client";

import type { Paid } from "./claude.server";

/** A failure with one of the codes the page knows what to do with. */
export class GardenError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly paid?: Paid,
  ) {
    super(message);
  }
}

export async function bearer(): Promise<string> {
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  if (!token) throw new GardenError("session_expired", "Sign in again.");
  return `Bearer ${token}`;
}
