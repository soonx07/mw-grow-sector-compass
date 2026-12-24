ALTER TABLE public.profiles
  ADD COLUMN blocked_at timestamptz,
  ADD COLUMN is_leader boolean NOT NULL DEFAULT false;

-- The admin's action password. No policies on purpose: only the functions below read it.
CREATE TABLE public.admin_action_pin (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  pin_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_action_pin TO service_role;
ALTER TABLE public.admin_action_pin ENABLE ROW LEVEL SECURITY;
INSERT INTO public.admin_action_pin (pin_hash) VALUES (encode(sha256(convert_to('1234', 'UTF8')), 'hex'));

CREATE FUNCTION public.admin_guard(p_pin text) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_admin uuid := auth.uid();
BEGIN
  IF v_admin IS NULL OR NOT public.has_role(v_admin, 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_action_pin WHERE pin_hash = encode(sha256(convert_to(coalesce(p_pin, ''), 'UTF8')), 'hex')) THEN
    RAISE EXCEPTION 'Wrong action password';
  END IF;
  RETURN v_admin;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_guard(text) FROM public, anon, authenticated;

CREATE FUNCTION public.admin_set_action_pin(p_current text, p_new text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM public.admin_guard(p_current);
  IF p_new IS NULL OR p_new !~ '^[0-9]{4,12}$' THEN RAISE EXCEPTION 'The action password must be 4 to 12 digits'; END IF;
  UPDATE public.admin_action_pin SET pin_hash = encode(sha256(convert_to(p_new, 'UTF8')), 'hex'), updated_at = now();
END $$;

-- Checks the admin and the action password, then names the member an account action is about.
CREATE FUNCTION public.admin_member_for_action(p_member_id text, p_pin text)
RETURNS TABLE(user_id uuid, is_admin boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user uuid;
BEGIN
  PERFORM public.admin_guard(p_pin);
  SELECT id INTO v_user FROM public.profiles WHERE member_id = upper(trim(coalesce(p_member_id, '')));
  IF NOT FOUND THEN RAISE EXCEPTION 'No member has this Member ID'; END IF;
  RETURN QUERY SELECT v_user, public.has_role(v_user, 'admin');
END $$;

CREATE FUNCTION public.admin_update_member(p_member_id text, p_full_name text, p_mobile text, p_pin text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_user uuid;
  v_name text := trim(coalesce(p_full_name, ''));
  v_mobile text := regexp_replace(coalesce(p_mobile, ''), '[\s()\-]', '', 'g');
BEGIN
  PERFORM public.admin_guard(p_pin);
  IF v_name = '' OR length(v_name) > 100 THEN RAISE EXCEPTION 'Enter the member''s name'; END IF;
  IF v_mobile !~ '^\+?[0-9]{7,15}$' THEN RAISE EXCEPTION 'Enter a valid mobile number'; END IF;
  BEGIN
    UPDATE public.profiles SET full_name = v_name, mobile = v_mobile
    WHERE member_id = upper(trim(coalesce(p_member_id, ''))) RETURNING id INTO v_user;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'This mobile number is already registered';
  END;
  IF v_user IS NULL THEN RAISE EXCEPTION 'No member has this Member ID'; END IF;
  RETURN v_user;
END $$;

CREATE FUNCTION public.admin_set_member_blocked(p_member_id text, p_blocked boolean, p_pin text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user uuid;
BEGIN
  PERFORM public.admin_guard(p_pin);
  IF p_blocked IS NULL THEN RAISE EXCEPTION 'Choose block or unblock'; END IF;
  SELECT id INTO v_user FROM public.profiles WHERE member_id = upper(trim(coalesce(p_member_id, '')));
  IF NOT FOUND THEN RAISE EXCEPTION 'No member has this Member ID'; END IF;
  IF p_blocked AND public.has_role(v_user, 'admin') THEN RAISE EXCEPTION 'An admin account cannot be blocked'; END IF;
  UPDATE public.profiles SET blocked_at = CASE WHEN p_blocked THEN coalesce(blocked_at, now()) ELSE NULL END WHERE id = v_user;
  RETURN v_user;
END $$;

CREATE FUNCTION public.admin_set_member_leader(p_member_id text, p_leader boolean, p_pin text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM public.admin_guard(p_pin);
  IF p_leader IS NULL THEN RAISE EXCEPTION 'Choose on or off'; END IF;
  UPDATE public.profiles SET is_leader = p_leader WHERE member_id = upper(trim(coalesce(p_member_id, '')));
  IF NOT FOUND THEN RAISE EXCEPTION 'No member has this Member ID'; END IF;
END $$;

ALTER TABLE public.wallet_entries DROP CONSTRAINT wallet_entries_kind_check, DROP CONSTRAINT wallet_entries_check;
ALTER TABLE public.wallet_entries
  ADD CONSTRAINT wallet_entries_kind_check CHECK (kind IN ('credit', 'debit', 'withdrawal', 'refund')),
  ADD CONSTRAINT wallet_entries_check CHECK (
       (kind = 'withdrawal' AND amount < 0 AND withdrawal_id IS NOT NULL)
    OR (kind = 'refund' AND amount > 0 AND withdrawal_id IS NOT NULL)
    OR (kind = 'credit' AND amount > 0 AND withdrawal_id IS NULL)
    OR (kind = 'debit' AND amount < 0 AND withdrawal_id IS NULL));

-- p_amount above zero adds funds, below zero removes them; the wallet never goes below zero.
CREATE FUNCTION public.admin_adjust_wallet(p_member_id text, p_amount numeric, p_note text, p_pin text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_admin uuid;
  v_user uuid;
  v_note text := trim(coalesce(p_note, ''));
  v_balance numeric;
  v_txn text;
BEGIN
  v_admin := public.admin_guard(p_pin);
  IF p_amount IS NULL OR p_amount = 0 OR abs(p_amount) > 10000000 OR p_amount <> round(p_amount, 2) THEN RAISE EXCEPTION 'Enter the amount'; END IF;
  IF length(v_note) < 3 OR length(v_note) > 300 THEN RAISE EXCEPTION 'Write what this amount is for'; END IF;
  SELECT id INTO v_user FROM public.profiles WHERE member_id = upper(trim(coalesce(p_member_id, ''))) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No member has this Member ID'; END IF;
  IF p_amount < 0 THEN
    SELECT coalesce(sum(amount), 0) INTO v_balance FROM public.wallet_entries WHERE user_id = v_user;
    IF -p_amount > v_balance THEN RAISE EXCEPTION 'This member''s wallet balance is only $%', trim_scale(v_balance); END IF;
  END IF;
  INSERT INTO public.wallet_entries (user_id, kind, amount, note, created_by)
  VALUES (v_user, CASE WHEN p_amount > 0 THEN 'credit' ELSE 'debit' END, p_amount, v_note, v_admin) RETURNING txn_ref INTO v_txn;
  RETURN v_txn;
END $$;

-- Activates a member without a payment from them: the activation amount is split as Plan Settings say.
CREATE FUNCTION public.admin_activate_member(p_member_id text, p_pin text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_admin uuid;
  v_user uuid;
  v_code text;
  v_activated timestamptz;
  v_set public.plan_settings%ROWTYPE;
  v_pay uuid;
BEGIN
  v_admin := public.admin_guard(p_pin);
  SELECT id, member_id, activated_at INTO v_user, v_code, v_activated FROM public.profiles
  WHERE member_id = upper(trim(coalesce(p_member_id, ''))) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No member has this Member ID'; END IF;
  IF v_activated IS NOT NULL THEN RAISE EXCEPTION 'This member is already active'; END IF;
  IF EXISTS (SELECT 1 FROM public.payment_requests WHERE user_id = v_user AND kind = 'activation' AND status = 'pending') THEN
    RAISE EXCEPTION 'This member has an activation payment waiting; approve or reject it first';
  END IF;
  SELECT * INTO v_set FROM public.plan_settings;
  INSERT INTO public.payment_requests (user_id, kind, account, amount, payment_reference, paid_amount, paid_currency, usd_inr_rate, status, admin_note, decided_by, decided_at)
  VALUES (v_user, 'activation', NULL, v_set.activation_short + v_set.activation_long,
          'ADMIN-' || v_code || '-' || to_char(now(), 'YYYYMMDDHH24MISS'),
          v_set.activation_short + v_set.activation_long, 'USD', v_set.usd_inr_rate,
          'approved', 'Activated directly by admin', v_admin, now())
  RETURNING id INTO v_pay;
  IF v_set.activation_short > 0 THEN
    INSERT INTO public.investments (user_id, payment_id, account, source, amount) VALUES (v_user, v_pay, 'short', 'activation', v_set.activation_short);
  END IF;
  IF v_set.activation_long > 0 THEN
    INSERT INTO public.investments (user_id, payment_id, account, source, amount) VALUES (v_user, v_pay, 'long', 'activation', v_set.activation_long);
  END IF;
  UPDATE public.profiles SET activated_at = now() WHERE id = v_user;
END $$;

REVOKE EXECUTE ON FUNCTION public.admin_set_action_pin(text, text), public.admin_member_for_action(text, text),
  public.admin_update_member(text, text, text, text), public.admin_set_member_blocked(text, boolean, text),
  public.admin_set_member_leader(text, boolean, text), public.admin_adjust_wallet(text, numeric, text, text),
  public.admin_activate_member(text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_action_pin(text, text), public.admin_member_for_action(text, text),
  public.admin_update_member(text, text, text, text), public.admin_set_member_blocked(text, boolean, text),
  public.admin_set_member_leader(text, boolean, text), public.admin_adjust_wallet(text, numeric, text, text),
  public.admin_activate_member(text, text) TO authenticated, service_role;

-- Blocked members cannot start a deposit or a withdrawal.
CREATE FUNCTION public.refuse_blocked_member() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.user_id AND blocked_at IS NOT NULL) THEN
    RAISE EXCEPTION 'This account is blocked';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.refuse_blocked_member() FROM public, anon, authenticated;
CREATE TRIGGER payment_requests_refuse_blocked BEFORE INSERT ON public.payment_requests
  FOR EACH ROW EXECUTE FUNCTION public.refuse_blocked_member();
CREATE TRIGGER withdrawal_requests_refuse_blocked BEFORE INSERT ON public.withdrawal_requests
  FOR EACH ROW EXECUTE FUNCTION public.refuse_blocked_member();

CREATE OR REPLACE FUNCTION public.admin_list_members(p_search text DEFAULT ''::text, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_q text := lower(trim(coalesce(p_search, '')));
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  IF coalesce(p_offset, 0) < 0 OR length(v_q) > 100 THEN RAISE EXCEPTION 'Invalid member search'; END IF;
  WITH m AS (
    SELECT p.id, p.member_id, p.full_name, p.mobile, p.sponsor_id, p.created_at, p.activated_at, p.blocked_at, p.is_leader, u.email
    FROM public.profiles p JOIN auth.users u ON u.id = p.id
    WHERE v_q = '' OR strpos(lower(p.full_name), v_q) > 0 OR strpos(lower(p.member_id), v_q) > 0
       OR strpos(lower(u.email), v_q) > 0 OR strpos(p.mobile, v_q) > 0
  ), page AS (
    SELECT * FROM m ORDER BY created_at DESC, member_id LIMIT 50 OFFSET coalesce(p_offset, 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM m),
    'rows', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'member_id', g.member_id, 'full_name', g.full_name, 'email', g.email, 'mobile', g.mobile,
      'sponsor_id', coalesce((SELECT s.member_id FROM public.profiles s WHERE s.id = g.sponsor_id), public.company_sponsor_code()),
      'created_at', g.created_at, 'activated_at', g.activated_at,
      'blocked', g.blocked_at IS NOT NULL, 'is_leader', g.is_leader, 'is_admin', public.has_role(g.id, 'admin'),
      'direct_members', (SELECT count(*) FROM public.profiles c WHERE c.sponsor_id = g.id),
      'short_amount', coalesce((SELECT sum(i.amount) FROM public.investments i WHERE i.user_id = g.id AND i.account = 'short'), 0),
      'long_amount', coalesce((SELECT sum(i.amount) FROM public.investments i WHERE i.user_id = g.id AND i.account = 'long'), 0),
      'wallet_balance', coalesce((SELECT sum(w.amount) FROM public.wallet_entries w WHERE w.user_id = g.id), 0)
    ) ORDER BY g.created_at DESC, g.member_id) FROM page g), '[]'::jsonb)
  ) INTO v_result;
  RETURN v_result;
END;
$function$;