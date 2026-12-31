-- One row for each person who connected a Google account: the lasting key Google gave for it, sealed by the server
-- (src/lib/google.server.ts). The browser never needs this table, and could not read what is sealed in it.
CREATE TABLE public.google_links (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  sealed text NOT NULL CHECK (char_length(sealed) <= 8000),
  email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 320),
  linked_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.google_links FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.google_links TO authenticated;
GRANT ALL ON public.google_links TO service_role;
ALTER TABLE public.google_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Person with allowed email manages their Google link" ON public.google_links
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.is_allowed_owner()))
  WITH CHECK (user_id = (select auth.uid()) AND (select public.is_allowed_owner()));
