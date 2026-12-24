-- Top-ups always go to the Short-Term account, whatever the caller asks for.
CREATE OR REPLACE FUNCTION public.submit_deposit(p_kind text, p_method text, p_paid_amount numeric, p_reference text, p_account text DEFAULT NULL) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ref text := trim(coalesce(p_reference, ''));
  v_activated timestamptz;
  v_set public.plan_settings%ROWTYPE;
  v_cur text;
  v_usd numeric;
  v_txn text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Please log in again'; END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('activation', 'topup') THEN RAISE EXCEPTION 'Unknown payment type'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.payment_methods WHERE method = p_method AND enabled AND trim(pay_to) <> '') THEN
    RAISE EXCEPTION 'This payment method is not available right now';
  END IF;
  IF length(v_ref) < 4 OR length(v_ref) > 100 THEN
    RAISE EXCEPTION 'Enter the % from your payment (4 to 100 characters)', CASE WHEN p_method = 'crypto' THEN 'transaction hash' ELSE 'UTR number' END;
  END IF;
  IF p_paid_amount IS NULL OR p_paid_amount <= 0 OR p_paid_amount > 1000000000 OR p_paid_amount <> round(p_paid_amount, 2) THEN
    RAISE EXCEPTION 'Enter the amount you paid';
  END IF;
  SELECT * INTO v_set FROM public.plan_settings;
  IF p_method = 'crypto' THEN
    v_cur := 'USD';
    v_usd := p_paid_amount;
  ELSE
    v_cur := 'INR';
    v_usd := round(p_paid_amount / v_set.usd_inr_rate, 2);
  END IF;

  SELECT activated_at INTO v_activated FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member account not found'; END IF;

  IF p_kind = 'activation' THEN
    IF v_activated IS NOT NULL THEN RAISE EXCEPTION 'Your membership is already active'; END IF;
    IF EXISTS (SELECT 1 FROM public.payment_requests WHERE user_id = v_uid AND kind = 'activation' AND status = 'pending') THEN
      RAISE EXCEPTION 'Your activation payment is already waiting for verification';
    END IF;
    IF v_usd <> v_set.activation_amount THEN
      RAISE EXCEPTION 'The activation payment is %', CASE WHEN v_cur = 'INR'
        THEN 'Rs ' || trim_scale(round(v_set.activation_amount * v_set.usd_inr_rate, 2))::text
        ELSE '$' || trim_scale(v_set.activation_amount)::text END;
    END IF;
    p_account := NULL;
  ELSE
    IF v_activated IS NULL THEN RAISE EXCEPTION 'Activate your membership before adding a deposit'; END IF;
    p_account := 'short';
    IF v_usd < v_set.topup_min OR v_usd > 10000000 OR mod(v_usd, v_set.topup_step) <> 0 THEN
      RAISE EXCEPTION 'A deposit must be at least $% and in multiples of $%', trim_scale(v_set.topup_min), trim_scale(v_set.topup_step);
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.payment_requests WHERE lower(payment_reference) = lower(v_ref) AND status IN ('pending', 'approved')) THEN
    RAISE EXCEPTION 'This payment reference has already been used';
  END IF;
  INSERT INTO public.payment_requests (user_id, kind, account, amount, payment_reference, method, paid_amount, paid_currency, usd_inr_rate)
  VALUES (v_uid, p_kind, p_account, v_usd, v_ref, p_method, p_paid_amount, v_cur, v_set.usd_inr_rate)
  RETURNING txn_ref INTO v_txn;
  RETURN v_txn;
END;
$$;

