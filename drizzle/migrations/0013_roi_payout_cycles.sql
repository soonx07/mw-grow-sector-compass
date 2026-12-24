-- Short-Term ROI schedule: the first payout falls due 45 days after activation, every later one 30 days apart.
-- Top-ups fall due every 30 days from their own date. Both day counts are kept in plan_settings.
ALTER TABLE public.plan_settings
  ADD COLUMN roi_first_payout_days integer NOT NULL DEFAULT 45 CHECK (roi_first_payout_days BETWEEN 1 AND 3650),
  ADD COLUMN roi_cycle_days integer NOT NULL DEFAULT 30 CHECK (roi_cycle_days BETWEEN 1 AND 3650);

-- How many payouts of an investment have fallen due by a date.
CREATE FUNCTION public.roi_payouts_due(p_start date, p_today date, p_first integer, p_cycle integer) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN p_today - p_start < p_first THEN 0 ELSE (p_today - p_start - p_first) / p_cycle + 1 END
$$;
REVOKE EXECUTE ON FUNCTION public.roi_payouts_due(date, date, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.roi_payouts_due(date, date, integer, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.income_run_closing(p_type text, p_by uuid) RETURNS text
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
  v_first integer;
  v_cycle integer;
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
    SELECT short_roi_monthly_pct, roi_first_payout_days, roi_cycle_days INTO v_rate, v_first, v_cycle FROM public.plan_settings;
    -- Every payout that has fallen due and has not been paid yet, once. The activation investment waits
    -- v_first days for its first payout; every later payout, and every top-up payout, comes v_cycle days apart.
    INSERT INTO public.income_lines (closing_id, user_id, income_type, amount, description, investment_id, month_no)
    SELECT v_closing, i.user_id, 'short_roi', round(i.amount * v_rate / 100, 4),
           format('Short-Term ROI on investment %s of %s (invested %s): %s%% × %s = %s for payout %s (%s to %s, %s days).',
                  i.txn_ref, public.fmt_usd(i.amount), to_char(i.accrual_start, 'FMDD Mon YYYY'), trim_scale(v_rate),
                  public.fmt_usd(i.amount), public.fmt_usd(round(i.amount * v_rate / 100, 4)), m,
                  to_char(i.accrual_start + CASE WHEN m = 1 THEN 0 ELSE f.first_days + (m - 2) * v_cycle END, 'FMDD Mon YYYY'),
                  to_char(i.accrual_start + f.first_days + (m - 1) * v_cycle, 'FMDD Mon YYYY'),
                  CASE WHEN m = 1 THEN f.first_days ELSE v_cycle END),
           i.id, m
    FROM public.investments i
    CROSS JOIN LATERAL (SELECT CASE WHEN i.source = 'activation' THEN v_first ELSE v_cycle END AS first_days) f
    CROSS JOIN LATERAL generate_series(1, public.roi_payouts_due(i.accrual_start, v_today, f.first_days, v_cycle)) AS m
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
           format('Short-Term ROI at %s%% per payout on %s payout(s), Short-Term principal %s: total %s.',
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
