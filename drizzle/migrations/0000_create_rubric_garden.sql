-- Allowed owner check (whole-address, lower case)
CREATE OR REPLACE FUNCTION public.is_allowed_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = 'acealba1999@gmail.com'
$$;
REVOKE EXECUTE ON FUNCTION public.is_allowed_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_allowed_owner() TO authenticated, service_role;

-- Refuse account rows for any other address. No email-verified check here:
-- verification is enforced at sign-in.
CREATE OR REPLACE FUNCTION public.enforce_allowed_signup_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.email IS NULL OR lower(NEW.email) <> 'acealba1999@gmail.com' THEN
    RAISE EXCEPTION 'This app is private. That email address is not allowed.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_allowed_signup_email() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER rubric_garden_allowed_email
BEFORE INSERT OR UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.enforce_allowed_signup_email();

-- Projects
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  criterion_goal integer NOT NULL DEFAULT 500,
  score_min integer NOT NULL DEFAULT 1,
  score_max integer NOT NULL DEFAULT 4,
  negative_score_near integer NOT NULL DEFAULT -1,
  negative_score_far integer NOT NULL DEFAULT -3,
  rules text NOT NULL DEFAULT '',
  own_voice text NOT NULL DEFAULT '',
  prompt text NOT NULL DEFAULT '',
  ideas_per_ask integer NOT NULL DEFAULT 12,
  auto_suggest boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_user_created_idx ON public.projects (user_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner with allowed email manages projects" ON public.projects
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.is_allowed_owner()))
  WITH CHECK (user_id = (select auth.uid()) AND (select public.is_allowed_owner()));

-- Sentences
CREATE TABLE public.sentences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  position integer NOT NULL,
  text text NOT NULL
);
CREATE INDEX sentences_project_position_idx ON public.sentences (project_id, position);
CREATE INDEX sentences_user_idx ON public.sentences (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sentences TO authenticated;
GRANT ALL ON public.sentences TO service_role;
ALTER TABLE public.sentences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner with allowed email manages sentences" ON public.sentences
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.is_allowed_owner()))
  WITH CHECK (
    user_id = (select auth.uid()) AND (select public.is_allowed_owner())
    AND project_id IN (SELECT id FROM public.projects WHERE user_id = (select auth.uid()))
  );

-- Criteria
CREATE TABLE public.criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  text text NOT NULL,
  type text NOT NULL CHECK (type IN ('Explicit', 'Implicit', 'Taste')),
  score integer NOT NULL,
  is_negative boolean GENERATED ALWAYS AS (score < 0) STORED,
  sentence_ids uuid[] NOT NULL DEFAULT '{}',
  sentence_text text NOT NULL DEFAULT '',
  why text NOT NULL DEFAULT '',
  where_to_check text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'ai' CHECK (source IN ('ai', 'typed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX criteria_project_created_idx ON public.criteria (project_id, created_at);
CREATE INDEX criteria_user_idx ON public.criteria (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.criteria TO authenticated;
GRANT ALL ON public.criteria TO service_role;
ALTER TABLE public.criteria ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner with allowed email manages criteria" ON public.criteria
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.is_allowed_owner()))
  WITH CHECK (
    user_id = (select auth.uid()) AND (select public.is_allowed_owner())
    AND project_id IN (SELECT id FROM public.projects WHERE user_id = (select auth.uid()))
  );