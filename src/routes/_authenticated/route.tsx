import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { isAllowedEmail } from "@/lib/access";

// Everything under this folder needs sign-in. The session lives in the browser, so the
// gate runs there. The database enforces the same rule on every row.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) throw redirect({ to: "/auth" });
    if (!isAllowedEmail(user.email)) {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth", search: { refused: "1" } });
    }
    return { userEmail: user.email ?? "" };
  },
  component: () => <Outlet />,
});
