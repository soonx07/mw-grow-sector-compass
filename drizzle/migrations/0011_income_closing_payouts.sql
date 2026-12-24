CREATE SEQUENCE public.closing_ref_seq START 1001;
CREATE SEQUENCE public.claim_ref_seq START 10001;

CREATE TABLE public.income_types (
  code text PRIMARY KEY CHECK (code IN ('short_roi', 'brokerage')),
  name text NOT NULL,
  sort_order integer NOT NULL,
  frequency text NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('daily', 'monthly', 'one_time')),
  closing_day integer NOT NULL DEFAULT 1 CHECK (closing_day BETWEEN 1 AND 28),
  closing_time time NOT NULL DEFAULT '00:00',
  one_time_at timestamptz,
  auto_run boolean NOT NULL DEFAULT false,
  deduction_pct numeric(5,2) NOT NULL DEFAULT 0 CHECK (deduction_pct >= 0 AND deduction_pct < 100),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.income_types TO authenticated;
GRANT ALL ON public.income_types TO service_role;
ALTER TABLE public.income_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read income types" ON public.income_types FOR SELECT TO authenticated USING (true);
INSERT INTO public.income_types (code, name, sort_order, closing_time) VALUES
  ('short_roi', 'Short-Term ROI', 1, '00:00'),
  ('brokerage', 'Brokerage Commission', 2, '01:00');

CREATE TABLE public.income_closings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  closing_ref text NOT NULL UNIQUE DEFAULT ('CLS' || nextval('public.closing_ref_seq')::text),
  income_type text NOT NULL REFERENCES public.income_types(code),
  frequency text NOT NULL,
  period_key text NOT NULL,
  period_label text NOT NULL,
  run_at timestamptz NOT NULL DEFAULT now(),
  run_by uuid,
  total_users integer NOT NULL DEFAULT 0,
  total_income numeric(14,2) NOT NULL DEFAULT 0,
  UNIQUE (income_type, period_key)
);
GRANT SELECT ON public.income_closings TO authenticated;
GRANT ALL ON public.income_closings TO service_role;
ALTER TABLE public.income_closings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read closings" ON public.income_closings FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.income_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_ref text NOT NULL UNIQUE DEFAULT ('CLM' || nextval('public.claim_ref_seq')::text),
  closing_id uuid NOT NULL REFERENCES public.income_closings(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  income_type text NOT NULL REFERENCES public.income_types(code),
  total_amount numeric(14,2) NOT NULL CHECK (total_amount > 0),
  lines_count integer NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'submitted', 'paid', 'rejected')),
  claimed_at timestamptz,
  decided_at timestamptz,
  decided_by uuid,
  deduction_pct numeric(5,2),
  deduction_amount numeric(14,2),
  net_amount numeric(14,2),
  wallet_txn_ref text UNIQUE,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (closing_id, user_id),
  CHECK ((status = 'paid') = (wallet_txn_ref IS NOT NULL))
);
CREATE INDEX income_claims_user_idx ON public.income_claims (user_id, created_at DESC);
CREATE INDEX income_claims_status_idx ON public.income_claims (status, created_at DESC);
GRANT SELECT ON public.income_claims TO authenticated;
GRANT ALL ON public.income_claims TO service_role;
ALTER TABLE public.income_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their own income claims" ON public.income_claims FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.income_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  closing_id uuid NOT NULL REFERENCES public.income_closings(id) ON DELETE RESTRICT,
  claim_id uuid REFERENCES public.income_claims(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  income_type text NOT NULL REFERENCES public.income_types(code),
  amount numeric(14,4) NOT NULL CHECK (amount > 0),
  description text NOT NULL,
  investment_id uuid REFERENCES public.investments(id) ON DELETE RESTRICT,
  month_no integer,
  source_line_id uuid REFERENCES public.income_lines(id) ON DELETE RESTRICT,
  level integer,
  brokerage_closing_id uuid REFERENCES public.income_closings(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- One ROI per investment per month, one brokerage per ROI line per level: nothing is generated twice.
CREATE UNIQUE INDEX income_lines_roi_once ON public.income_lines (investment_id, month_no) WHERE income_type = 'short_roi';
CREATE UNIQUE INDEX income_lines_brokerage_once ON public.income_lines (source_line_id, level) WHERE income_type = 'brokerage';
CREATE INDEX income_lines_claim_idx ON public.income_lines (claim_id);
CREATE INDEX income_lines_closing_idx ON public.income_lines (closing_id, user_id);
CREATE INDEX income_lines_user_idx ON public.income_lines (user_id);
CREATE INDEX income_lines_unbrokered_idx ON public.income_lines (id) WHERE income_type = 'short_roi' AND brokerage_closing_id IS NULL;
GRANT SELECT ON public.income_lines TO authenticated;
GRANT ALL ON public.income_lines TO service_role;
ALTER TABLE public.income_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their own income lines" ON public.income_lines FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

-- user_id NULL means the notice is for the admins.
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);
GRANT SELECT ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their own notifications" ON public.notifications FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (user_id IS NULL AND (select public.has_role((select auth.uid()), 'admin'))));

CREATE TABLE public.admin_action_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid,
  action text NOT NULL,
  details text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_action_log_created_idx ON public.admin_action_log (created_at DESC);
GRANT SELECT ON public.admin_action_log TO authenticated;
GRANT ALL ON public.admin_action_log TO service_role;
ALTER TABLE public.admin_action_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read the action log" ON public.admin_action_log FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE FUNCTION public.fmt_usd(p numeric) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT '$' || CASE WHEN p = round(p, 2) THEN to_char(p, 'FM999999999990.00') ELSE to_char(p, 'FM999999999990.0000') END $$;

-- Runs one closing. p_by NULL means the automatic schedule ran it.
CREATE FUNCTION public.income_run_closing(p_type text, p_by uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_type public.income_types%ROWTYPE;
  v_ist timestamp := now() AT TIME ZONE 'Asia/Kolkata';
  v_today date;
  v_key text;
  v_label text;
  v_closing uuid;
  v_ref text;
  v_rate numeric;
  v_users integer;
  v_total numeric;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('mw_income_closing'));
  SELECT * INTO v_type FROM public.income_types WHERE code = p_type;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown income type'; END IF;
  v_today := v_ist::date;
  IF v_type.frequency = 'monthly' THEN
    v_key := to_char(v_ist, 'YYYY-MM');
    v_label := 'Monthly closing · ' || to_char(v_ist, 'FMMonth YYYY');
  ELSIF v_type.frequency = 'daily' THEN
    v_key := to_char(v_ist, 'YYYY-MM-DD');
    v_label := 'Daily closing · ' || to_char(v_ist, 'FMDD Mon YYYY');
  ELSE
    IF v_type.one_time_at IS NULL THEN RAISE EXCEPTION 'Set the date and time of this one-time closing first'; END IF;
    v_key := 'ONCE-' || to_char(v_type.one_time_at AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDDHH24MI');
    v_label := 'One-time closing · ' || to_char(v_type.one_time_at AT TIME ZONE 'Asia/Kolkata', 'FMDD Mon YYYY HH24:MI');
  END IF;
  SELECT closing_ref INTO v_ref FROM public.income_closings WHERE income_type = p_type AND period_key = v_key;
  IF FOUND THEN RAISE EXCEPTION '% is already closed for this period (%)', v_type.name, v_ref; END IF;

  INSERT INTO public.income_closings (income_type, frequency, period_key, period_label, run_by)
  VALUES (p_type, v_type.frequency, v_key, v_label, p_by) RETURNING id, closing_ref INTO v_closing, v_ref;

  IF p_type = 'short_roi' THEN
    SELECT short_roi_monthly_pct INTO v_rate FROM public.plan_settings;
    -- Every completed month of every Short-Term investment that has not been paid yet, once.
    INSERT INTO public.income_lines (closing_id, user_id, income_type, amount, description, investment_id, month_no)
    SELECT v_closing, i.user_id, 'short_roi', round(i.amount * v_rate / 100, 4),
           format('Short-Term ROI on investment %s of %s (invested %s): %s%% monthly × %s = %s for month %s (%s to %s).',
                  i.txn_ref, public.fmt_usd(i.amount), to_char(i.accrual_start, 'FMDD Mon YYYY'), trim_scale(v_rate),
                  public.fmt_usd(i.amount), public.fmt_usd(round(i.amount * v_rate / 100, 4)), m,
                  to_char(i.accrual_start + make_interval(months => m - 1), 'FMDD Mon YYYY'),
                  to_char(i.accrual_start + make_interval(months => m), 'FMDD Mon YYYY')),
           i.id, m
    FROM public.investments i
    CROSS JOIN LATERAL generate_series(1, (extract(year FROM age(v_today, i.accrual_start)) * 12 + extract(month FROM age(v_today, i.accrual_start)))::integer) AS m
    WHERE i.account = 'short' AND i.accrual_start <= v_today AND round(i.amount * v_rate / 100, 4) > 0
      AND NOT EXISTS (SELECT 1 FROM public.income_lines l WHERE l.income_type = 'short_roi' AND l.investment_id = i.id AND l.month_no = m);
  ELSE
    -- Brokerage on every ROI line that has not had brokerage worked out yet, up to 15 sponsors above the earner.
    WITH RECURSIVE up AS (
      SELECT r.id AS line_id, r.user_id AS earner, r.amount, r.investment_id, r.month_no, p.sponsor_id AS upline, 1 AS lvl
      FROM public.income_lines r JOIN public.profiles p ON p.id = r.user_id
      WHERE r.income_type = 'short_roi' AND r.brokerage_closing_id IS NULL
      UNION ALL
      SELECT u.line_id, u.earner, u.amount, u.investment_id, u.month_no, p.sponsor_id, u.lvl + 1
      FROM up u JOIN public.profiles p ON p.id = u.upline
      WHERE u.lvl < 15
    )
    INSERT INTO public.income_lines (closing_id, user_id, income_type, amount, description, source_line_id, level)
    SELECT v_closing, u.upline, 'brokerage', round(u.amount * b.percent / 100, 4),
           format('Level %s brokerage from %s (%s): %s%% of their Short-Term ROI of %s for month %s of investment %s = %s.',
                  u.lvl, e.full_name, e.member_id, trim_scale(b.percent), public.fmt_usd(u.amount), u.month_no, i.txn_ref,
                  public.fmt_usd(round(u.amount * b.percent / 100, 4))),
           u.line_id, u.lvl
    FROM up u
    JOIN public.brokerage_levels b ON b.level = u.lvl
    JOIN public.profiles s ON s.id = u.upline
    JOIN public.profiles e ON e.id = u.earner
    JOIN public.investments i ON i.id = u.investment_id
    WHERE u.upline IS NOT NULL AND s.activated_at IS NOT NULL AND round(u.amount * b.percent / 100, 4) > 0;

    UPDATE public.income_lines SET brokerage_closing_id = v_closing
    WHERE income_type = 'short_roi' AND brokerage_closing_id IS NULL;
  END IF;

  INSERT INTO public.income_claims (closing_id, user_id, income_type, total_amount, lines_count, description)
  SELECT v_closing, l.user_id, p_type, round(sum(l.amount), 2), count(*),
         CASE WHEN p_type = 'short_roi' THEN
           format('Short-Term ROI at %s%% monthly on %s investment-month(s), Short-Term principal %s: total %s.',
                  trim_scale(v_rate), count(*), public.fmt_usd((SELECT coalesce(sum(i.amount), 0) FROM public.investments i
                    WHERE i.id IN (SELECT l2.investment_id FROM public.income_lines l2 WHERE l2.closing_id = v_closing AND l2.user_id = l.user_id))),
                  public.fmt_usd(round(sum(l.amount), 2)))
         ELSE
           format('Brokerage commission on the Short-Term ROI of %s team member(s), level(s) L%s to L%s, %s ROI payment(s): total %s.',
                  (SELECT count(DISTINCT r.user_id) FROM public.income_lines b2 JOIN public.income_lines r ON r.id = b2.source_line_id
                    WHERE b2.closing_id = v_closing AND b2.user_id = l.user_id),
                  min(l.level), max(l.level), count(*), public.fmt_usd(round(sum(l.amount), 2)))
         END
  FROM public.income_lines l
  WHERE l.closing_id = v_closing
  GROUP BY l.user_id
  HAVING round(sum(l.amount), 2) > 0;

  UPDATE public.income_lines l SET claim_id = c.id
  FROM public.income_claims c
  WHERE c.closing_id = v_closing AND l.closing_id = v_closing AND l.user_id = c.user_id;

  SELECT count(*), coalesce(sum(total_amount), 0) INTO v_users, v_total FROM public.income_claims WHERE closing_id = v_closing;
  UPDATE public.income_closings SET total_users = v_users, total_income = v_total WHERE id = v_closing;

  INSERT INTO public.notifications (user_id, title, body, link)
  SELECT c.user_id, v_type.name || ' is ready to claim',
         format('%s: %s is waiting for you. Open My Income and press Claim.', v_label, public.fmt_usd(c.total_amount)), '/income'
  FROM public.income_claims c WHERE c.closing_id = v_closing;

  INSERT INTO public.admin_action_log (admin_id, action, details)
  VALUES (p_by, CASE WHEN p_by IS NULL THEN 'Automatic closing' ELSE 'Closing run' END,
          format('%s — %s (%s): %s member(s), %s generated.', v_type.name, v_label, v_ref, v_users, public.fmt_usd(v_total)));
  RETURN v_ref;
END $$;
REVOKE EXECUTE ON FUNCTION public.income_run_closing(text, uuid) FROM public, anon, authenticated;

-- Called by the hourly schedule: runs each automatic closing whose time has come and that is not done yet.
CREATE FUNCTION public.run_due_income_closings() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  t public.income_types%ROWTYPE;
  v_ist timestamp := now() AT TIME ZONE 'Asia/Kolkata';
  v_key text;
  v_due boolean;
  v_done integer := 0;
BEGIN
  FOR t IN SELECT * FROM public.income_types WHERE auto_run ORDER BY sort_order LOOP
    IF t.frequency = 'daily' THEN
      v_due := v_ist::time >= t.closing_time;
      v_key := to_char(v_ist, 'YYYY-MM-DD');
    ELSIF t.frequency = 'monthly' THEN
      v_due := extract(day FROM v_ist) > t.closing_day OR (extract(day FROM v_ist) = t.closing_day AND v_ist::time >= t.closing_time);
      v_key := to_char(v_ist, 'YYYY-MM');
    ELSE
      v_due := t.one_time_at IS NOT NULL AND now() >= t.one_time_at;
      v_key := 'ONCE-' || to_char(t.one_time_at AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDDHH24MI');
    END IF;
    IF v_due AND NOT EXISTS (SELECT 1 FROM public.income_closings WHERE income_type = t.code AND period_key = v_key) THEN
      PERFORM public.income_run_closing(t.code, NULL);
      v_done := v_done + 1;
    END IF;
  END LOOP;
  RETURN v_done;
END $$;
REVOKE EXECUTE ON FUNCTION public.run_due_income_closings() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_due_income_closings() TO service_role;

CREATE FUNCTION public.admin_run_income_closing(p_type text, p_pin text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_admin uuid;
BEGIN
  v_admin := public.admin_guard(p_pin);
  RETURN public.income_run_closing(p_type, v_admin);
END $$;

CREATE FUNCTION public.admin_save_income_type(p_code text, p_frequency text, p_day integer, p_time text, p_one_time_at timestamptz,
                                              p_auto boolean, p_deduction numeric, p_pin text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_admin uuid; v_name text;
BEGIN
  v_admin := public.admin_guard(p_pin);
  IF p_frequency IS NULL OR p_frequency NOT IN ('daily', 'monthly', 'one_time') THEN RAISE EXCEPTION 'Choose daily, monthly or one-time'; END IF;
  IF p_day IS NULL OR p_day < 1 OR p_day > 28 THEN RAISE EXCEPTION 'The closing day must be between 1 and 28'; END IF;
  IF p_time IS NULL OR p_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN RAISE EXCEPTION 'Enter the closing time'; END IF;
  IF p_frequency = 'one_time' AND p_one_time_at IS NULL THEN RAISE EXCEPTION 'Enter the date and time of the one-time closing'; END IF;
  IF p_deduction IS NULL OR p_deduction < 0 OR p_deduction >= 100 OR p_deduction <> round(p_deduction, 2) THEN
    RAISE EXCEPTION 'The deduction must be from 0 to below 100 percent';
  END IF;
  UPDATE public.income_types
  SET frequency = p_frequency, closing_day = p_day, closing_time = p_time::time, one_time_at = p_one_time_at,
      auto_run = coalesce(p_auto, false), deduction_pct = p_deduction, updated_at = now()
  WHERE code = p_code RETURNING name INTO v_name;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown income type'; END IF;
  INSERT INTO public.admin_action_log (admin_id, action, details)
  VALUES (v_admin, 'Closing settings changed',
          format('%s: %s, day %s at %s IST, automatic %s, default deduction %s%%.', v_name, p_frequency, p_day, p_time,
                 CASE WHEN coalesce(p_auto, false) THEN 'on' ELSE 'off' END, trim_scale(p_deduction)));
END $$;

-- Member asks for an income to be paid. It can be claimed once only.
CREATE FUNCTION public.claim_income(p_claim_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.income_claims%ROWTYPE;
  v_who text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Please log in'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid AND blocked_at IS NOT NULL) THEN RAISE EXCEPTION 'This account is blocked'; END IF;
  UPDATE public.income_claims SET status = 'submitted', claimed_at = now()
  WHERE id = p_claim_id AND user_id = v_uid AND status = 'available' RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'This income has already been claimed'; END IF;
  SELECT full_name || ' (' || member_id || ')' INTO v_who FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (NULL, 'New income claim', format('%s claimed %s (%s).', v_who, public.fmt_usd(v_row.total_amount), v_row.claim_ref), '/admin/income-closing');
END $$;

-- Admin releases a claim: the wallet credit and the Paid status happen together or not at all.
CREATE FUNCTION public.admin_release_income(p_claim_id uuid, p_deduct boolean, p_pct numeric, p_note text, p_pin text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_admin uuid;
  v_row public.income_claims%ROWTYPE;
  v_name text;
  v_label text;
  v_pct numeric;
  v_ded numeric;
  v_net numeric;
  v_txn text;
BEGIN
  v_admin := public.admin_guard(p_pin);
  IF p_deduct IS NULL THEN RAISE EXCEPTION 'Choose full amount or after deduction'; END IF;
  SELECT * INTO v_row FROM public.income_claims WHERE id = p_claim_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Claim not found'; END IF;
  IF v_row.status <> 'submitted' THEN RAISE EXCEPTION 'This claim is not waiting for payment'; END IF;
  IF p_deduct THEN
    IF p_pct IS NULL OR p_pct <= 0 OR p_pct >= 100 OR p_pct <> round(p_pct, 2) THEN RAISE EXCEPTION 'Enter a deduction above 0 and below 100 percent'; END IF;
    v_pct := p_pct;
  ELSE
    v_pct := 0;
  END IF;
  v_ded := round(v_row.total_amount * v_pct / 100, 2);
  v_net := v_row.total_amount - v_ded;
  IF v_net <= 0 THEN RAISE EXCEPTION 'Nothing would be left to pay after this deduction'; END IF;
  SELECT t.name, c.period_label INTO v_name, v_label
  FROM public.income_closings c JOIN public.income_types t ON t.code = c.income_type WHERE c.id = v_row.closing_id;

  INSERT INTO public.wallet_entries (user_id, kind, amount, note, created_by)
  VALUES (v_row.user_id, 'credit', v_net,
          format('%s, %s (%s): earned %s, deduction %s%% = %s, credited %s.', v_name, v_label, v_row.claim_ref,
                 public.fmt_usd(v_row.total_amount), trim_scale(v_pct), public.fmt_usd(v_ded), public.fmt_usd(v_net)),
          v_admin)
  RETURNING txn_ref INTO v_txn;

  UPDATE public.income_claims
  SET status = 'paid', decided_at = now(), decided_by = v_admin, deduction_pct = v_pct, deduction_amount = v_ded, net_amount = v_net,
      wallet_txn_ref = v_txn, admin_note = nullif(left(trim(coalesce(p_note, '')), 500), '')
  WHERE id = p_claim_id;

  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_row.user_id, 'Income paid to your wallet',
          format('%s, %s: %s credited to your wallet (earned %s, deduction %s). Transaction %s.', v_name, v_label,
                 public.fmt_usd(v_net), public.fmt_usd(v_row.total_amount), public.fmt_usd(v_ded), v_txn), '/payout-ledger');
  INSERT INTO public.admin_action_log (admin_id, action, details)
  VALUES (v_admin, 'Payment released',
          format('%s for %s: earned %s, deduction %s%% = %s, credited %s, transaction %s.', v_row.claim_ref,
                 (SELECT member_id FROM public.profiles WHERE id = v_row.user_id), public.fmt_usd(v_row.total_amount),
                 trim_scale(v_pct), public.fmt_usd(v_ded), public.fmt_usd(v_net), v_txn));
  RETURN v_txn;
END $$;

CREATE FUNCTION public.admin_reject_income(p_claim_id uuid, p_note text, p_pin text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_admin uuid;
  v_row public.income_claims%ROWTYPE;
  v_note text := left(trim(coalesce(p_note, '')), 500);
BEGIN
  v_admin := public.admin_guard(p_pin);
  IF length(v_note) < 3 THEN RAISE EXCEPTION 'Write why this claim is rejected'; END IF;
  UPDATE public.income_claims SET status = 'rejected', decided_at = now(), decided_by = v_admin, admin_note = v_note
  WHERE id = p_claim_id AND status = 'submitted' RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'This claim is not waiting for payment'; END IF;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_row.user_id, 'Income claim rejected', format('Your claim %s for %s was rejected: %s', v_row.claim_ref, public.fmt_usd(v_row.total_amount), v_note), '/payout-ledger');
  INSERT INTO public.admin_action_log (admin_id, action, details)
  VALUES (v_admin, 'Claim rejected', format('%s for %s (%s): %s', v_row.claim_ref,
          (SELECT member_id FROM public.profiles WHERE id = v_row.user_id), public.fmt_usd(v_row.total_amount), v_note));
END $$;

CREATE FUNCTION public.mark_notifications_read() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  UPDATE public.notifications SET read_at = now()
  WHERE read_at IS NULL AND (user_id = auth.uid() OR (user_id IS NULL AND public.has_role(auth.uid(), 'admin')));
$$;

-- The payout ledger. Members get their own rows; an admin asking for scope "all" gets everyone's.
CREATE FUNCTION public.income_ledger(p_filters jsonb DEFAULT '{}'::jsonb, p_offset integer DEFAULT 0, p_limit integer DEFAULT 50) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_uid uuid := auth.uid();
  f jsonb := coalesce(p_filters, '{}'::jsonb);
  v_all boolean;
  v_member text := lower(trim(coalesce(f->>'member', '')));
  v_type text := coalesce(f->>'type', '');
  v_freq text := coalesce(f->>'frequency', '');
  v_closing text := upper(trim(coalesce(f->>'closing', '')));
  v_claim text := coalesce(f->>'claim', '');
  v_pay text := coalesce(f->>'payment', '');
  v_txn text := upper(trim(coalesce(f->>'txn', '')));
  v_from date;
  v_to date;
  v_result jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Please log in'; END IF;
  v_all := coalesce(f->>'scope', '') = 'all';
  IF v_all AND NOT public.has_role(v_uid, 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  IF coalesce(p_offset, 0) < 0 OR coalesce(p_limit, 0) < 0 OR coalesce(p_limit, 0) > 1000 OR length(f::text) > 2000 THEN RAISE EXCEPTION 'Invalid ledger request'; END IF;
  IF coalesce(f->>'from', '') ~ '^\d{4}-\d{2}-\d{2}$' THEN v_from := (f->>'from')::date; END IF;
  IF coalesce(f->>'to', '') ~ '^\d{4}-\d{2}-\d{2}$' THEN v_to := (f->>'to')::date; END IF;

  WITH m AS (
    SELECT c.id, c.claim_ref, c.created_at, c.income_type, c.total_amount, c.lines_count, c.description, c.status, c.claimed_at, c.decided_at,
           c.deduction_pct, c.deduction_amount, c.net_amount, c.wallet_txn_ref, c.admin_note,
           p.member_id, p.full_name, t.name AS type_name, t.deduction_pct AS default_deduction_pct,
           k.closing_ref, k.frequency, k.period_label
    FROM public.income_claims c
    JOIN public.profiles p ON p.id = c.user_id
    JOIN public.income_types t ON t.code = c.income_type
    JOIN public.income_closings k ON k.id = c.closing_id
    WHERE (v_all OR c.user_id = v_uid)
      AND (v_member = '' OR strpos(lower(p.member_id), v_member) > 0 OR strpos(lower(p.full_name), v_member) > 0)
      AND (v_type = '' OR c.income_type = v_type)
      AND (v_freq = '' OR k.frequency = v_freq)
      AND (v_closing = '' OR strpos(k.closing_ref, v_closing) > 0)
      AND (v_claim = '' OR c.status = v_claim)
      AND (v_pay = '' OR (v_pay = 'pending' AND c.status IN ('available', 'submitted')) OR c.status = v_pay)
      AND (v_txn = '' OR strpos(coalesce(c.wallet_txn_ref, ''), v_txn) > 0 OR strpos(c.claim_ref, v_txn) > 0)
      AND (v_from IS NULL OR (c.created_at AT TIME ZONE 'Asia/Kolkata')::date >= v_from)
      AND (v_to IS NULL OR (c.created_at AT TIME ZONE 'Asia/Kolkata')::date <= v_to)
  ), page AS (
    SELECT * FROM m ORDER BY created_at DESC, claim_ref DESC LIMIT coalesce(p_limit, 50) OFFSET coalesce(p_offset, 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM m),
    'summary', (SELECT jsonb_build_object(
        'income_generated', coalesce(sum(total_amount), 0),
        'claims', count(*) FILTER (WHERE status <> 'available'),
        'pending_claims', count(*) FILTER (WHERE status = 'submitted'),
        'unclaimed', count(*) FILTER (WHERE status = 'available'),
        'paid_total', coalesce(sum(total_amount) FILTER (WHERE status = 'paid'), 0),
        'deductions', coalesce(sum(deduction_amount) FILTER (WHERE status = 'paid'), 0),
        'credited', coalesce(sum(net_amount) FILTER (WHERE status = 'paid'), 0)) FROM m),
    'rows', coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.created_at DESC, g.claim_ref DESC) FROM page g), '[]'::jsonb)
  ) INTO v_result;
  RETURN v_result;
END $$;

CREATE FUNCTION public.admin_income_closings() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.run_at DESC) FROM (
    SELECT k.closing_ref, k.income_type, t.name AS type_name, k.frequency, k.period_label, k.run_at, k.run_by IS NULL AS automatic,
           k.total_users, k.total_income,
           (SELECT count(*) FROM public.income_claims c WHERE c.closing_id = k.id AND c.status = 'submitted') AS pending_claims,
           (SELECT count(*) FROM public.income_claims c WHERE c.closing_id = k.id AND c.status = 'available') AS unclaimed
    FROM public.income_closings k JOIN public.income_types t ON t.code = k.income_type
    ORDER BY k.run_at DESC LIMIT 100) x), '[]'::jsonb);
END $$;

REVOKE EXECUTE ON FUNCTION public.admin_run_income_closing(text, text),
  public.admin_save_income_type(text, text, integer, text, timestamptz, boolean, numeric, text),
  public.claim_income(uuid), public.admin_release_income(uuid, boolean, numeric, text, text),
  public.admin_reject_income(uuid, text, text), public.mark_notifications_read(),
  public.income_ledger(jsonb, integer, integer), public.admin_income_closings() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_run_income_closing(text, text),
  public.admin_save_income_type(text, text, integer, text, timestamptz, boolean, numeric, text),
  public.claim_income(uuid), public.admin_release_income(uuid, boolean, numeric, text, text),
  public.admin_reject_income(uuid, text, text), public.mark_notifications_read(),
  public.income_ledger(jsonb, integer, integer), public.admin_income_closings() TO authenticated, service_role;