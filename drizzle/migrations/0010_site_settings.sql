REVOKE EXECUTE ON FUNCTION public.admin_credit_wallet(text, numeric, text) FROM public, anon, authenticated;

CREATE TABLE public.site_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  member_id_prefix text NOT NULL DEFAULT 'MW' CHECK (member_id_prefix ~ '^[A-Z]{2,5}$'),
  registration_open boolean NOT NULL DEFAULT true,
  site_blocked boolean NOT NULL DEFAULT false,
  one_mobile_one_id boolean NOT NULL DEFAULT true,
  popup_enabled boolean NOT NULL DEFAULT false,
  popup_on_home boolean NOT NULL DEFAULT true,
  popup_on_dashboard boolean NOT NULL DEFAULT true,
  popup_image_path text CHECK (popup_image_path IS NULL OR popup_image_path ~ '^[a-z0-9.-]{1,100}$'),
  popup_note text NOT NULL DEFAULT '' CHECK (length(popup_note) <= 1000 AND coalesce(array_length(regexp_split_to_array(trim(popup_note), '\s+'), 1), 0) <= 100),
  news_enabled boolean NOT NULL DEFAULT false,
  news_text text NOT NULL DEFAULT '' CHECK (length(news_text) <= 500),
  color_main text CHECK (color_main IS NULL OR color_main ~ '^#[0-9a-fA-F]{6}$'),
  color_highlight text CHECK (color_highlight IS NULL OR color_highlight ~ '^#[0-9a-fA-F]{6}$'),
  color_accent text CHECK (color_accent IS NULL OR color_accent ~ '^#[0-9a-fA-F]{6}$'),
  logo_path text CHECK (logo_path IS NULL OR logo_path ~ '^[a-z0-9.-]{1,100}$'),
  meta_description text NOT NULL DEFAULT '' CHECK (length(meta_description) <= 300),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads site settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins update site settings" ON public.site_settings FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
INSERT INTO public.site_settings DEFAULT VALUES;

CREATE POLICY "Anyone views site assets" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'site-assets');
CREATE POLICY "Admins add site assets" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'site-assets' AND (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins replace site assets" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'site-assets' AND (select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK (bucket_id = 'site-assets' AND (select public.has_role((select auth.uid()), 'admin')));

-- The mobile rule is now a setting, so it is checked in the functions below instead of by a constraint.
ALTER TABLE public.profiles DROP CONSTRAINT profiles_mobile_key;
CREATE INDEX profiles_mobile_idx ON public.profiles (mobile);

CREATE OR REPLACE FUNCTION public.generate_member_id()
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_prefix text := coalesce((SELECT member_id_prefix FROM public.site_settings), 'MW');
  v_id text;
BEGIN
  LOOP
    v_id := v_prefix || (100001 + floor(random() * 899999)::integer)::text;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE member_id = v_id);
  END LOOP;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_name text := trim(coalesce(NEW.raw_user_meta_data->>'full_name', ''));
  v_mobile text := regexp_replace(coalesce(NEW.raw_user_meta_data->>'mobile', ''), '[\s()\-]', '', 'g');
  v_code text := upper(trim(coalesce(NEW.raw_user_meta_data->>'sponsor_code', '')));
  v_sponsor uuid;
  v_site public.site_settings%ROWTYPE;
BEGIN
  SELECT * INTO v_site FROM public.site_settings;
  IF NOT v_site.registration_open THEN
    RAISE EXCEPTION 'Registration is closed';
  END IF;
  IF v_name = '' OR length(v_name) > 100 THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;
  IF v_mobile !~ '^\+?[0-9]{7,15}$' THEN
    RAISE EXCEPTION 'A valid mobile number is required';
  END IF;
  IF v_site.one_mobile_one_id AND EXISTS (SELECT 1 FROM public.profiles WHERE mobile = v_mobile) THEN
    RAISE EXCEPTION 'This mobile number is already registered';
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
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_member(p_member_id text, p_full_name text, p_mobile text, p_pin text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_user uuid;
  v_name text := trim(coalesce(p_full_name, ''));
  v_mobile text := regexp_replace(coalesce(p_mobile, ''), '[\s()\-]', '', 'g');
BEGIN
  PERFORM public.admin_guard(p_pin);
  IF v_name = '' OR length(v_name) > 100 THEN RAISE EXCEPTION 'Enter the member''s name'; END IF;
  IF v_mobile !~ '^\+?[0-9]{7,15}$' THEN RAISE EXCEPTION 'Enter a valid mobile number'; END IF;
  SELECT id INTO v_user FROM public.profiles WHERE member_id = upper(trim(coalesce(p_member_id, ''))) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No member has this Member ID'; END IF;
  IF (SELECT one_mobile_one_id FROM public.site_settings)
     AND EXISTS (SELECT 1 FROM public.profiles WHERE mobile = v_mobile AND id <> v_user) THEN
    RAISE EXCEPTION 'This mobile number is already registered';
  END IF;
  UPDATE public.profiles SET full_name = v_name, mobile = v_mobile WHERE id = v_user;
  RETURN v_user;
END $$;

-- Lets the server confirm the caller is an admin who knows the action password.
CREATE FUNCTION public.admin_check_pin(p_pin text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM public.admin_guard(p_pin);
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_check_pin(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_check_pin(text) TO authenticated, service_role;