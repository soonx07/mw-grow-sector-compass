CREATE SEQUENCE public.member_no_seq START WITH 100001;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  member_id text NOT NULL UNIQUE DEFAULT ('MW' || nextval('public.member_no_seq')::text),
  full_name text NOT NULL,
  mobile text NOT NULL UNIQUE,
  sponsor_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX profiles_sponsor_id_idx ON public.profiles (sponsor_id, created_at DESC);

GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
GRANT USAGE ON SEQUENCE public.member_no_seq TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read their own profile" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (select auth.uid()));

-- The company's own Sponsor ID: members who join directly under the company have no sponsor row.
CREATE FUNCTION public.company_sponsor_code() RETURNS text
  LANGUAGE sql IMMUTABLE SET search_path = public
  AS $$ SELECT 'MW100000'::text $$;

CREATE FUNCTION public.handle_new_user() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_name text := trim(coalesce(NEW.raw_user_meta_data->>'full_name', ''));
  v_mobile text := regexp_replace(coalesce(NEW.raw_user_meta_data->>'mobile', ''), '[\s()\-]', '', 'g');
  v_code text := upper(trim(coalesce(NEW.raw_user_meta_data->>'sponsor_code', '')));
  v_sponsor uuid;
BEGIN
  IF v_name = '' OR length(v_name) > 100 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_mobile !~ '^\+?[0-9]{7,15}$' THEN
    RAISE EXCEPTION 'A valid mobile number is required';
  END IF;
  IF v_code = public.company_sponsor_code() THEN
    v_sponsor := NULL;
  ELSE
    SELECT id INTO v_sponsor FROM public.profiles WHERE member_id = v_code;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid Sponsor ID';
    END IF;
  END IF;
  INSERT INTO public.profiles (id, full_name, mobile, sponsor_id)
  VALUES (NEW.id, v_name, v_mobile, v_sponsor);
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- The signed-in member's sponsor (company ID when they joined directly under the company).
CREATE FUNCTION public.get_my_sponsor()
  RETURNS TABLE (member_id text, full_name text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT coalesce(s.member_id, public.company_sponsor_code()), coalesce(s.full_name, 'MW Grow')
  FROM public.profiles p
  LEFT JOIN public.profiles s ON s.id = p.sponsor_id
  WHERE p.id = (select auth.uid());
$$;

-- People the signed-in member referred directly. Never returns mobile numbers.
CREATE FUNCTION public.get_my_team()
  RETURNS TABLE (member_id text, full_name text, joined_at timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.member_id, p.full_name, p.created_at
  FROM public.profiles p
  WHERE p.sponsor_id = (select auth.uid())
  ORDER BY p.created_at DESC, p.member_id
  LIMIT 500;
$$;

CREATE FUNCTION public.get_my_team_count() RETURNS integer
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT count(*)::integer FROM public.profiles p WHERE p.sponsor_id = (select auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_sponsor(), public.get_my_team(), public.get_my_team_count() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_my_sponsor(), public.get_my_team(), public.get_my_team_count() TO authenticated, service_role;