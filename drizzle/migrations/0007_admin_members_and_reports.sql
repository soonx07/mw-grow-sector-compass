-- Every member with contact and business details. Admins only.
CREATE FUNCTION public.admin_list_members(p_search text DEFAULT '', p_offset integer DEFAULT 0) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_q text := lower(trim(coalesce(p_search, '')));
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  IF coalesce(p_offset, 0) < 0 OR length(v_q) > 100 THEN RAISE EXCEPTION 'Invalid member search'; END IF;
  WITH m AS (
    SELECT p.id, p.member_id, p.full_name, p.mobile, p.sponsor_id, p.created_at, p.activated_at, u.email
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
      'direct_members', (SELECT count(*) FROM public.profiles c WHERE c.sponsor_id = g.id),
      'short_amount', coalesce((SELECT sum(i.amount) FROM public.investments i WHERE i.user_id = g.id AND i.account = 'short'), 0),
      'long_amount', coalesce((SELECT sum(i.amount) FROM public.investments i WHERE i.user_id = g.id AND i.account = 'long'), 0),
      'wallet_balance', coalesce((SELECT sum(w.amount) FROM public.wallet_entries w WHERE w.user_id = g.id), 0)
    ) ORDER BY g.created_at DESC, g.member_id) FROM page g), '[]'::jsonb)
  ) INTO v_result;
  RETURN v_result;
END;
$$;

-- Business plan totals. Admins only.
CREATE FUNCTION public.admin_report() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  SELECT jsonb_build_object(
    'members', (SELECT count(*) FROM public.profiles),
    'active_members', (SELECT count(activated_at) FROM public.profiles),
    'deposits_approved', (SELECT coalesce(sum(amount), 0) FROM public.payment_requests WHERE status = 'approved'),
    'deposits_pending', (SELECT coalesce(sum(amount), 0) FROM public.payment_requests WHERE status = 'pending'),
    'deposits_pending_count', (SELECT count(*) FROM public.payment_requests WHERE status = 'pending'),
    'activation_total', (SELECT coalesce(sum(amount), 0) FROM public.investments WHERE source = 'activation'),
    'topup_total', (SELECT coalesce(sum(amount), 0) FROM public.investments WHERE source = 'topup'),
    'short_principal', (SELECT coalesce(sum(amount), 0) FROM public.investments WHERE account = 'short'),
    'long_principal', (SELECT coalesce(sum(amount), 0) FROM public.investments WHERE account = 'long'),
    'monthly_roi_estimate', (SELECT round(coalesce(sum(i.amount), 0) * s.short_roi_monthly_pct / 100, 2)
                             FROM public.plan_settings s LEFT JOIN public.investments i ON i.account = 'short' GROUP BY s.short_roi_monthly_pct),
    'wallet_credited', (SELECT coalesce(sum(amount), 0) FROM public.wallet_entries WHERE kind = 'credit'),
    'wallet_outstanding', (SELECT coalesce(sum(amount), 0) FROM public.wallet_entries),
    'withdrawals_paid', (SELECT coalesce(sum(amount), 0) FROM public.withdrawal_requests WHERE status = 'approved'),
    'withdrawals_net', (SELECT coalesce(sum(net_amount), 0) FROM public.withdrawal_requests WHERE status = 'approved'),
    'charges_collected', (SELECT coalesce(sum(charge_amount), 0) FROM public.withdrawal_requests WHERE status = 'approved'),
    'withdrawals_pending', (SELECT coalesce(sum(amount), 0) FROM public.withdrawal_requests WHERE status = 'pending'),
    'withdrawals_pending_count', (SELECT count(*) FROM public.withdrawal_requests WHERE status = 'pending'),
    'by_method', coalesce((SELECT jsonb_agg(jsonb_build_object('method', x.method, 'count', x.n, 'usd', x.usd, 'paid', x.paid, 'currency', x.cur) ORDER BY x.method)
      FROM (SELECT coalesce(method, 'other') AS method, count(*) AS n, sum(amount) AS usd, sum(coalesce(paid_amount, amount)) AS paid,
                   coalesce(max(paid_currency), 'USD') AS cur
            FROM public.payment_requests WHERE status = 'approved' GROUP BY coalesce(method, 'other')) x), '[]'::jsonb),
    'months', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'month', to_char(d.m, 'YYYY-MM'),
        'new_members', (SELECT count(*) FROM public.profiles p WHERE p.created_at >= d.m AND p.created_at < d.m + interval '1 month'),
        'deposits', (SELECT coalesce(sum(q.amount), 0) FROM public.payment_requests q WHERE q.status = 'approved' AND q.decided_at >= d.m AND q.decided_at < d.m + interval '1 month'),
        'withdrawals', (SELECT coalesce(sum(w.amount), 0) FROM public.withdrawal_requests w WHERE w.status = 'approved' AND w.decided_at >= d.m AND w.decided_at < d.m + interval '1 month')
      ) ORDER BY d.m DESC)
      FROM generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') AS d(m)), '[]'::jsonb)
  ) INTO v_result;
  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_list_members(text, integer), public.admin_report() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_members(text, integer), public.admin_report() TO authenticated, service_role;