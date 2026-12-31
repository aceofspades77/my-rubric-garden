-- Who may use the garden. Until now one address stood in the functions below; now they ask this list.
-- is_allowed_owner keeps its name, because every row rule asks it, and means: this person is on the list.
CREATE TABLE public.garden_people (
  email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND email ~ '^[^@\s]+@[^@\s]+$' AND char_length(email) <= 320),
  role text NOT NULL DEFAULT 'guest' CHECK (role IN ('owner', 'guest')),
  added_at timestamptz NOT NULL DEFAULT now()
);
DO $$
BEGIN
  IF (SELECT count(*) FROM auth.users) <> 1 THEN
    RAISE EXCEPTION 'There has to be exactly one account, the owner''s, when this runs.';
  END IF;
END;
$$;
INSERT INTO public.garden_people (email, role) SELECT lower(email), 'owner' FROM auth.users;

CREATE FUNCTION public.garden_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role FROM public.garden_people WHERE email = lower(coalesce(auth.jwt() ->> 'email', ''))
$$;
REVOKE EXECUTE ON FUNCTION public.garden_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.garden_role() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_allowed_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT public.garden_role() IS NOT NULL
$$;

CREATE OR REPLACE FUNCTION public.enforce_allowed_signup_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.garden_people WHERE email = lower(NEW.email)) THEN
    RAISE EXCEPTION 'This app is private. That email address is not allowed.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- The owner sees the list, and adds and removes guests. The owner's own row cannot be changed from the site.
REVOKE ALL ON public.garden_people FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.garden_people TO authenticated;
GRANT ALL ON public.garden_people TO service_role;
ALTER TABLE public.garden_people ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner sees the people" ON public.garden_people
  FOR SELECT TO authenticated USING ((select public.garden_role()) = 'owner');
CREATE POLICY "Owner adds guests" ON public.garden_people
  FOR INSERT TO authenticated WITH CHECK ((select public.garden_role()) = 'owner' AND role = 'guest');
CREATE POLICY "Owner removes guests" ON public.garden_people
  FOR DELETE TO authenticated USING ((select public.garden_role()) = 'owner' AND role = 'guest');

-- The AI accounts each person brought, sealed by the server (src/lib/ai-links.server.ts). One of them answers.
CREATE TABLE public.ai_links (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('claude', 'anthropic_key', 'openai_key')),
  sealed text NOT NULL CHECK (char_length(sealed) <= 20000),
  hint text NOT NULL DEFAULT '' CHECK (char_length(hint) <= 60),
  active boolean NOT NULL DEFAULT false,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, provider)
);
CREATE UNIQUE INDEX ai_links_one_answers ON public.ai_links (user_id) WHERE active;
REVOKE ALL ON public.ai_links FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_links TO authenticated;
GRANT ALL ON public.ai_links TO service_role;
ALTER TABLE public.ai_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Person on the list manages their AI accounts" ON public.ai_links
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.is_allowed_owner()))
  WITH CHECK (user_id = (select auth.uid()) AND (select public.is_allowed_owner()));

-- Lets one of the caller's accounts answer from now on. false: there is no such account, and nothing changed.
CREATE FUNCTION public.ai_use(p_provider text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  PERFORM 1 FROM public.ai_links WHERE user_id = (select auth.uid()) AND provider = p_provider FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  UPDATE public.ai_links SET active = false WHERE user_id = (select auth.uid()) AND active AND provider <> p_provider;
  UPDATE public.ai_links SET active = true WHERE user_id = (select auth.uid()) AND provider = p_provider;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ai_use(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ai_use(text) TO authenticated, service_role;
