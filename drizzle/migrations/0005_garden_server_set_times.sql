-- The save time of a document is always the database's clock, whatever the caller sends.
CREATE FUNCTION public.garden_docs_stamp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.saved_at := clock_timestamp();
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.garden_docs_stamp() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER garden_docs_stamp
  BEFORE INSERT OR UPDATE ON public.garden_docs
  FOR EACH ROW EXECUTE FUNCTION public.garden_docs_stamp();

-- A lease keeps the rules of garden_lock also when its row is written directly:
-- at most 600 seconds, no taking over while another holder's lease runs, and the turn is counted here.
CREATE FUNCTION public.garden_locks_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
BEGIN
  NEW.until := least(NEW.until, v_now + interval '600 seconds');
  IF TG_OP = 'INSERT' THEN
    NEW.turn := 1;
    RETURN NEW;
  END IF;
  IF NEW.user_id <> OLD.user_id OR NEW.id <> OLD.id THEN
    RAISE EXCEPTION 'A lease cannot be moved' USING ERRCODE = '42501';
  END IF;
  IF NEW.holder <> OLD.holder AND OLD.until > v_now THEN
    RAISE EXCEPTION 'This lease is still held' USING ERRCODE = '42501';
  END IF;
  NEW.turn := OLD.turn + (NEW.holder <> OLD.holder)::int;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.garden_locks_rules() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER garden_locks_rules
  BEFORE INSERT OR UPDATE ON public.garden_locks
  FOR EACH ROW EXECUTE FUNCTION public.garden_locks_rules();