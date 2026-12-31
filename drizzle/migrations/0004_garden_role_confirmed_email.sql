-- A person's place on the list now counts only for an account whose email address is confirmed.
-- The address is read from the account itself, not from the claim in the token, which a sign-in
-- provider can fill in without having checked it. is_allowed_owner() and every row rule ask this function.
CREATE OR REPLACE FUNCTION public.garden_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM auth.users u
  JOIN public.garden_people p ON p.email = lower(u.email)
  WHERE u.id = (select auth.uid())
    AND u.email_confirmed_at IS NOT NULL
$$;
REVOKE EXECUTE ON FUNCTION public.garden_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.garden_role() TO authenticated, service_role;