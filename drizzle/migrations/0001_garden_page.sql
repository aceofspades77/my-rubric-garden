-- Rubric Garden's documents, letter for letter as the page saves them (json keeps the text as it is, jsonb would not).
CREATE TABLE public.garden_docs (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_.~:@+-]{1,200}$'),
  data json NOT NULL CHECK (octet_length(data::text) <= 300000),
  saved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, id)
);
REVOKE ALL ON public.garden_docs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.garden_docs TO authenticated;
GRANT ALL ON public.garden_docs TO service_role;
ALTER TABLE public.garden_docs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner with allowed email manages garden documents" ON public.garden_docs
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.is_allowed_owner()))
  WITH CHECK (user_id = (select auth.uid()) AND (select public.is_allowed_owner()));

-- Short leases, so that two devices do not save in the same second.
CREATE TABLE public.garden_locks (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  id text NOT NULL CHECK (char_length(id) <= 200),
  holder text NOT NULL CHECK (char_length(holder) <= 200),
  until timestamptz NOT NULL,
  turn bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, id)
);
REVOKE ALL ON public.garden_locks FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.garden_locks TO authenticated;
GRANT ALL ON public.garden_locks TO service_role;
ALTER TABLE public.garden_locks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner with allowed email manages garden locks" ON public.garden_locks
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND (select public.is_allowed_owner()))
  WITH CHECK (user_id = (select auth.uid()) AND (select public.is_allowed_owner()));

-- Saves one document and says when. Runs as the caller, so the policies above decide.
CREATE FUNCTION public.garden_put(p_id text, p_data text)
RETURNS timestamptz
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  INSERT INTO public.garden_docs (user_id, id, data)
  VALUES ((select auth.uid()), p_id, p_data::json)
  ON CONFLICT (user_id, id) DO UPDATE SET data = excluded.data, saved_at = clock_timestamp()
  RETURNING saved_at;
$$;

-- Asks for a lease. mine: it was given. left: milliseconds it still runs. turn: goes up each time it changes hands.
CREATE FUNCTION public.garden_lock(p_id text, p_holder text, p_ms integer)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_until timestamptz := v_now + make_interval(secs => least(600000, greatest(1000, p_ms)) / 1000.0);
  v_turn bigint;
BEGIN
  INSERT INTO public.garden_locks AS l (user_id, id, holder, until)
  VALUES ((select auth.uid()), p_id, p_holder, v_until)
  ON CONFLICT (user_id, id) DO UPDATE
    SET holder = excluded.holder, until = excluded.until, turn = l.turn + (l.holder <> excluded.holder)::int
    WHERE l.holder = excluded.holder OR l.until <= v_now
  RETURNING l.turn INTO v_turn;
  IF FOUND THEN
    RETURN json_build_object('mine', true, 'left', ceil(extract(epoch FROM v_until - v_now) * 1000), 'turn', v_turn);
  END IF;
  RETURN (
    SELECT json_build_object('mine', false, 'left', greatest(0, ceil(extract(epoch FROM l.until - v_now) * 1000)), 'turn', l.turn)
    FROM public.garden_locks l
    WHERE l.user_id = (select auth.uid()) AND l.id = p_id
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.garden_put(text, text), public.garden_lock(text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.garden_put(text, text), public.garden_lock(text, text, integer) TO authenticated, service_role;

-- Grader pictures and videos: a private bucket (garden-files), one folder per person.
CREATE POLICY "Owner with allowed email reads garden files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'garden-files' AND (storage.foldername(name))[1] = (select auth.uid())::text AND (select public.is_allowed_owner()));
CREATE POLICY "Owner with allowed email adds garden files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'garden-files' AND (storage.foldername(name))[1] = (select auth.uid())::text AND (select public.is_allowed_owner()));
CREATE POLICY "Owner with allowed email deletes garden files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'garden-files' AND (storage.foldername(name))[1] = (select auth.uid())::text AND (select public.is_allowed_owner()));
