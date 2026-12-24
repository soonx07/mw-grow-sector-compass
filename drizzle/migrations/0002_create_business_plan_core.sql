-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'member');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "Admins read all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role((select auth.uid()), 'admin'));

ALTER TABLE public.profiles ADD COLUMN activated_at timestamptz;

-- Plan settings: one row, every number of the plan lives here rather than in code.
CREATE TABLE public.plan_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  activation_amount numeric(14,2) NOT NULL DEFAULT 20 CHECK (activation_amount > 0),
  activation_short numeric(14,2) NOT NULL DEFAULT 10 CHECK (activation_short >= 0),
  activation_long numeric(14,2) NOT NULL DEFAULT 10 CHECK (activation_long >= 0),
  topup_min numeric(14,2) NOT NULL DEFAULT 10 CHECK (topup_min > 0),
  topup_step numeric(14,2) NOT NULL DEFAULT 10 CHECK (topup_step > 0),
  short_roi_monthly_pct numeric(6,3) NOT NULL DEFAULT 3 CHECK (short_roi_monthly_pct >= 0 AND short_roi_monthly_pct <= 100),
  payouts_live boolean NOT NULL DEFAULT false,
  payment_instructions text NOT NULL DEFAULT '' CHECK (length(payment_instructions) <= 2000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (activation_short + activation_long = activation_amount)
);
GRANT SELECT, UPDATE ON public.plan_settings TO authenticated;
GRANT ALL ON public.plan_settings TO service_role;
ALTER TABLE public.plan_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read plan settings" ON public.plan_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins update plan settings" ON public.plan_settings FOR UPDATE TO authenticated
  USING (public.has_role((select auth.uid()), 'admin')) WITH CHECK (public.has_role((select auth.uid()), 'admin'));
INSERT INTO public.plan_settings (id) VALUES (true);

CREATE TABLE public.brokerage_levels (
  level integer PRIMARY KEY CHECK (level BETWEEN 1 AND 15),
  percent numeric(6,3) NOT NULL CHECK (percent >= 0 AND percent <= 100)
);
GRANT SELECT, UPDATE ON public.brokerage_levels TO authenticated;
GRANT ALL ON public.brokerage_levels TO service_role;
ALTER TABLE public.brokerage_levels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read brokerage levels" ON public.brokerage_levels FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins update brokerage levels" ON public.brokerage_levels FOR UPDATE TO authenticated
  USING (public.has_role((select auth.uid()), 'admin')) WITH CHECK (public.has_role((select auth.uid()), 'admin'));
INSERT INTO public.brokerage_levels (level, percent) VALUES
  (1,10),(2,5),(3,4),(4,3),(5,2),(6,1),(7,1),(8,1),(9,1),(10,0.5),(11,0.5),(12,0.5),(13,0.5),(14,0.5),(15,0.5);

CREATE TABLE public.reward_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('leadership', 'travel', 'award')),
  clients integer NOT NULL CHECK (clients > 0),
  volume_inr numeric(16,2),
  title text,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (kind, clients)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reward_milestones TO authenticated;
GRANT ALL ON public.reward_milestones TO service_role;
ALTER TABLE public.reward_milestones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read active milestones" ON public.reward_milestones FOR SELECT TO authenticated
  USING (active OR public.has_role((select auth.uid()), 'admin'));
CREATE POLICY "Admins manage milestones" ON public.reward_milestones FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()), 'admin')) WITH CHECK (public.has_role((select auth.uid()), 'admin'));
INSERT INTO public.reward_milestones (kind, clients, volume_inr, title) VALUES
  ('leadership', 100, NULL, '10%'), ('leadership', 200, NULL, '20%'), ('leadership', 300, NULL, '30%'),
  ('leadership', 400, NULL, '40%'), ('leadership', 500, NULL, '50%'), ('leadership', 700, NULL, '70%'),
  ('leadership', 1000, NULL, '100%'),
  ('travel', 10, 20000, 'Business Trip'), ('travel', 100, 500000, 'Goa'), ('travel', 200, 1000000, 'Kerala'),
  ('travel', 300, 2100000, 'Thailand'), ('travel', 500, 5000000, 'Dubai'), ('travel', 700, 20000000, 'China'),
  ('travel', 1000, 50000000, 'Singapore'),
  ('award', 10, 500000, NULL), ('award', 100, 2000000, NULL), ('award', 200, 5000000, NULL),
  ('award', 300, 10000000, NULL), ('award', 500, 20000000, NULL), ('award', 700, 40000000, NULL),
  ('award', 1000, 80000000, NULL);

-- Payments a member reports; nothing is credited until an admin verifies one.
CREATE SEQUENCE public.payment_ref_seq START WITH 100001;
CREATE SEQUENCE public.investment_ref_seq START WITH 100001;

CREATE TABLE public.payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  txn_ref text NOT NULL UNIQUE DEFAULT ('PAY' || nextval('public.payment_ref_seq')::text),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('activation', 'topup')),
  account text CHECK (account IN ('short', 'long')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'USD',
  payment_reference text NOT NULL CHECK (length(payment_reference) BETWEEN 4 AND 100),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  admin_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'activation' AND account IS NULL) OR (kind = 'topup' AND account IS NOT NULL))
);
CREATE INDEX payment_requests_user_idx ON public.payment_requests (user_id, created_at DESC);
CREATE INDEX payment_requests_status_idx ON public.payment_requests (status, created_at);
CREATE UNIQUE INDEX payment_requests_one_activation_idx ON public.payment_requests (user_id)
  WHERE kind = 'activation' AND status IN ('pending', 'approved');
CREATE UNIQUE INDEX payment_requests_reference_idx ON public.payment_requests (lower(payment_reference))
  WHERE status IN ('pending', 'approved');
GRANT SELECT ON public.payment_requests TO authenticated;
GRANT ALL ON public.payment_requests TO service_role;
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their own payments" ON public.payment_requests FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.has_role((select auth.uid()), 'admin'));

CREATE TABLE public.investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  txn_ref text NOT NULL UNIQUE DEFAULT ('INV' || nextval('public.investment_ref_seq')::text),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  payment_id uuid NOT NULL REFERENCES public.payment_requests(id) ON DELETE RESTRICT,
  account text NOT NULL CHECK (account IN ('short', 'long')),
  source text NOT NULL CHECK (source IN ('activation', 'topup')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'USD',
  accrual_start date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payment_id, account)
);
CREATE INDEX investments_user_idx ON public.investments (user_id, created_at DESC);
GRANT SELECT ON public.investments TO authenticated;
GRANT ALL ON public.investments TO service_role;
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their own investments" ON public.investments FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.has_role((select auth.uid()), 'admin'));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE roles && array['public', 'anon']::name[] AND concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') THEN
    RAISE EXCEPTION 'a policy that calls has_role still applies to anon';
  END IF;
END $$;

-- Member reports the activation payment.
CREATE FUNCTION public.submit_activation(p_reference text) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ref text := trim(coalesce(p_reference, ''));
  v_activated timestamptz;
  v_amount numeric;
  v_txn text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Please log in again'; END IF;
  IF length(v_ref) < 4 OR length(v_ref) > 100 THEN RAISE EXCEPTION 'Enter the payment reference (4 to 100 characters)'; END IF;
  SELECT activated_at INTO v_activated FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member account not found'; END IF;
  IF v_activated IS NOT NULL THEN RAISE EXCEPTION 'Your membership is already active'; END IF;
  IF EXISTS (SELECT 1 FROM public.payment_requests WHERE user_id = v_uid AND kind = 'activation' AND status = 'pending') THEN
    RAISE EXCEPTION 'Your activation payment is already waiting for verification';
  END IF;
  IF EXISTS (SELECT 1 FROM public.payment_requests WHERE lower(payment_reference) = lower(v_ref) AND status IN ('pending', 'approved')) THEN
    RAISE EXCEPTION 'This payment reference has already been used';
  END IF;
  SELECT activation_amount INTO v_amount FROM public.plan_settings;
  INSERT INTO public.payment_requests (user_id, kind, amount, payment_reference)
  VALUES (v_uid, 'activation', v_amount, v_ref) RETURNING txn_ref INTO v_txn;
  RETURN v_txn;
END;
$$;

-- Member reports a top-up payment.
CREATE FUNCTION public.submit_topup(p_amount numeric, p_account text, p_reference text) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ref text := trim(coalesce(p_reference, ''));
  v_activated timestamptz;
  v_min numeric;
  v_step numeric;
  v_txn text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Please log in again'; END IF;
  IF p_account IS NULL OR p_account NOT IN ('short', 'long') THEN RAISE EXCEPTION 'Choose Short-Term or Long-Term'; END IF;
  IF length(v_ref) < 4 OR length(v_ref) > 100 THEN RAISE EXCEPTION 'Enter the payment reference (4 to 100 characters)'; END IF;
  SELECT activated_at INTO v_activated FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member account not found'; END IF;
  IF v_activated IS NULL THEN RAISE EXCEPTION 'Activate your membership before adding a top-up'; END IF;
  SELECT topup_min, topup_step INTO v_min, v_step FROM public.plan_settings;
  IF p_amount IS NULL OR p_amount < v_min OR p_amount > 10000000 OR mod(p_amount, v_step) <> 0 THEN
    RAISE EXCEPTION 'Top-up must be at least $% and in multiples of $%', trim_scale(v_min), trim_scale(v_step);
  END IF;
  IF EXISTS (SELECT 1 FROM public.payment_requests WHERE lower(payment_reference) = lower(v_ref) AND status IN ('pending', 'approved')) THEN
    RAISE EXCEPTION 'This payment reference has already been used';
  END IF;
  INSERT INTO public.payment_requests (user_id, kind, account, amount, payment_reference)
  VALUES (v_uid, 'topup', p_account, p_amount, v_ref) RETURNING txn_ref INTO v_txn;
  RETURN v_txn;
END;
$$;

CREATE FUNCTION public.cancel_payment(p_id uuid) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.payment_requests SET status = 'cancelled', decided_at = now()
  WHERE id = p_id AND user_id = auth.uid() AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'This payment can no longer be cancelled'; END IF;
END;
$$;

-- Admin verifies or rejects a payment. Approval is the only way balances are created.
CREATE FUNCTION public.admin_decide_payment(p_id uuid, p_approve boolean, p_note text DEFAULT NULL) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_pay public.payment_requests%ROWTYPE;
  v_set public.plan_settings%ROWTYPE;
  v_activated timestamptz;
BEGIN
  IF v_admin IS NULL OR NOT public.has_role(v_admin, 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  SELECT * INTO v_pay FROM public.payment_requests WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  IF v_pay.status <> 'pending' THEN RAISE EXCEPTION 'This payment was already %', v_pay.status; END IF;

  IF p_approve THEN
    SELECT activated_at INTO v_activated FROM public.profiles WHERE id = v_pay.user_id FOR UPDATE;
    IF v_pay.kind = 'activation' THEN
      IF v_activated IS NOT NULL THEN RAISE EXCEPTION 'This member is already active'; END IF;
      SELECT * INTO v_set FROM public.plan_settings;
      IF v_set.activation_short + v_set.activation_long <> v_pay.amount THEN
        RAISE EXCEPTION 'The activation amount changed since this payment was submitted; reject it and ask the member to resubmit';
      END IF;
      IF v_set.activation_short > 0 THEN
        INSERT INTO public.investments (user_id, payment_id, account, source, amount)
        VALUES (v_pay.user_id, v_pay.id, 'short', 'activation', v_set.activation_short);
      END IF;
      IF v_set.activation_long > 0 THEN
        INSERT INTO public.investments (user_id, payment_id, account, source, amount)
        VALUES (v_pay.user_id, v_pay.id, 'long', 'activation', v_set.activation_long);
      END IF;
      UPDATE public.profiles SET activated_at = now() WHERE id = v_pay.user_id;
    ELSE
      IF v_activated IS NULL THEN RAISE EXCEPTION 'This member is not active yet'; END IF;
      INSERT INTO public.investments (user_id, payment_id, account, source, amount)
      VALUES (v_pay.user_id, v_pay.id, v_pay.account, 'topup', v_pay.amount);
    END IF;
  END IF;

  UPDATE public.payment_requests
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      admin_note = nullif(left(trim(coalesce(p_note, '')), 500), ''),
      decided_by = v_admin, decided_at = now()
  WHERE id = p_id;
END;
$$;

-- Totals per level of the signed-in member's team, 15 levels deep. Counts and amounts only.
CREATE FUNCTION public.get_my_team_levels()
  RETURNS TABLE (level integer, members integer, active integer, short_principal numeric, volume numeric)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH RECURSIVE down AS (
    SELECT p.id, 1 AS lvl, p.activated_at FROM public.profiles p WHERE p.sponsor_id = (select auth.uid())
    UNION ALL
    SELECT p.id, d.lvl + 1, p.activated_at FROM public.profiles p JOIN down d ON p.sponsor_id = d.id WHERE d.lvl < 15
  )
  SELECT d.lvl, count(*)::integer, count(d.activated_at)::integer,
         coalesce(sum(i.short_amount), 0), coalesce(sum(i.total_amount), 0)
  FROM down d
  LEFT JOIN LATERAL (
    SELECT sum(amount) FILTER (WHERE account = 'short') AS short_amount, sum(amount) AS total_amount
    FROM public.investments WHERE user_id = d.id
  ) i ON true
  GROUP BY d.lvl ORDER BY d.lvl;
$$;

CREATE FUNCTION public.admin_overview()
  RETURNS TABLE (members integer, active_members integer, pending_payments integer, verified_deposits numeric, short_principal numeric, long_principal numeric)
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  RETURN QUERY SELECT
    (SELECT count(*)::integer FROM public.profiles),
    (SELECT count(activated_at)::integer FROM public.profiles),
    (SELECT count(*)::integer FROM public.payment_requests WHERE status = 'pending'),
    (SELECT coalesce(sum(amount), 0) FROM public.payment_requests WHERE status = 'approved'),
    (SELECT coalesce(sum(amount), 0) FROM public.investments WHERE account = 'short'),
    (SELECT coalesce(sum(amount), 0) FROM public.investments WHERE account = 'long');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_activation(text), public.submit_topup(numeric, text, text), public.cancel_payment(uuid),
  public.admin_decide_payment(uuid, boolean, text), public.get_my_team_levels(), public.admin_overview() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_activation(text), public.submit_topup(numeric, text, text), public.cancel_payment(uuid),
  public.admin_decide_payment(uuid, boolean, text), public.get_my_team_levels(), public.admin_overview() TO authenticated, service_role;