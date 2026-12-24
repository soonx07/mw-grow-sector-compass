CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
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

DELETE FROM public.admin_invites WHERE email LIKE '%@%';
COMMENT ON TABLE public.admin_invites IS 'DEPRECATED: admin rights are granted by hand in user_roles, never from an email at sign-up';