import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { isOwner } from "@/lib/access";

// Everything under this folder needs sign-in. The session lives in the browser, so the
// gate runs there. The database enforces the same rule on every row and file.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    if (!(await isOwner())) {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth", search: { refused: "1" } });
    }
    return { userId: data.user.id };
  },
  component: () => <Outlet />,
});
