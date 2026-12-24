-- Random Member IDs for new members (existing members keep theirs).
CREATE FUNCTION public.generate_member_id() RETURNS text
  LANGUAGE plpgsql VOLATILE SET search_path = public
AS $$
DECLARE
  v_id text;
BEGIN
  LOOP
    v_id := 'MW' || (100001 + floor(random() * 899999)::integer)::text;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE member_id = v_id);
  END LOOP;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.generate_member_id() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_member_id() TO service_role;
ALTER TABLE public.profiles ALTER COLUMN member_id SET DEFAULT public.generate_member_id();
COMMENT ON SEQUENCE public.member_no_seq IS 'DEPRECATED: Member IDs are random, see generate_member_id()';

-- Dollar rate and withdrawal charge.
ALTER TABLE public.plan_settings
  ADD COLUMN usd_inr_rate numeric(12,4) NOT NULL DEFAULT 100 CHECK (usd_inr_rate > 0 AND usd_inr_rate <= 100000),
  ADD COLUMN withdrawal_charge_pct numeric(6,3) NOT NULL DEFAULT 5 CHECK (withdrawal_charge_pct >= 0 AND withdrawal_charge_pct < 100);
COMMENT ON COLUMN public.plan_settings.payment_instructions IS 'DEPRECATED: replaced by payment_methods';

-- Where members send money: one row per method.
CREATE TABLE public.payment_methods (
  method text PRIMARY KEY CHECK (method IN ('bank', 'upi', 'crypto')),
  enabled boolean NOT NULL DEFAULT true,
  pay_to text NOT NULL DEFAULT '' CHECK (length(pay_to) <= 200),
  details text NOT NULL DEFAULT '' CHECK (length(details) <= 1000),
  qr_path text CHECK (qr_path IS NULL OR length(qr_path) <= 300),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.payment_methods TO authenticated;
GRANT ALL ON public.payment_methods TO service_role;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read payment methods" ON public.payment_methods FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins update payment methods" ON public.payment_methods FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
INSERT INTO public.payment_methods (method) VALUES ('bank'), ('upi'), ('crypto');

-- Scanner photos (bucket payment-qr).
CREATE POLICY "Members view payment scanner photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-qr');
CREATE POLICY "Admins add payment scanner photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'payment-qr' AND (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins replace payment scanner photos" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'payment-qr' AND (select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK (bucket_id = 'payment-qr' AND (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins remove payment scanner photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'payment-qr' AND (select public.has_role((select auth.uid()), 'admin')));

-- What the member actually paid, and how.
ALTER TABLE public.payment_requests
  ADD COLUMN method text CHECK (method IN ('bank', 'upi', 'crypto')),
  ADD COLUMN paid_amount numeric(16,2) CHECK (paid_amount > 0),
  ADD COLUMN paid_currency text CHECK (paid_currency IN ('INR', 'USD')),
  ADD COLUMN usd_inr_rate numeric(12,4);

DROP FUNCTION public.submit_activation(text);
DROP FUNCTION public.submit_topup(numeric, text, text);

-- Member reports a payment by bank, UPI (rupees) or crypto (dollars). Rupees convert at the saved dollar rate.
CREATE FUNCTION public.submit_deposit(p_kind text, p_method text, p_paid_amount numeric, p_reference text, p_account text DEFAULT NULL) RETURNS text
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
    IF p_account IS NULL OR p_account NOT IN ('short', 'long') THEN RAISE EXCEPTION 'Choose Short-Term or Long-Term'; END IF;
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

-- Withdrawals and the wallet they come out of.
CREATE SEQUENCE public.withdrawal_ref_seq START WITH 100001;
CREATE SEQUENCE public.wallet_ref_seq START WITH 100001;

CREATE TABLE public.withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  txn_ref text NOT NULL UNIQUE DEFAULT ('WDR' || nextval('public.withdrawal_ref_seq')::text),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  charge_pct numeric(6,3) NOT NULL CHECK (charge_pct >= 0 AND charge_pct < 100),
  charge_amount numeric(14,2) NOT NULL CHECK (charge_amount >= 0),
  net_amount numeric(14,2) NOT NULL CHECK (net_amount > 0),
  method text NOT NULL CHECK (method IN ('bank', 'upi', 'crypto')),
  usd_inr_rate numeric(12,4) NOT NULL,
  payout_amount numeric(16,2) NOT NULL CHECK (payout_amount > 0),
  payout_currency text NOT NULL CHECK (payout_currency IN ('INR', 'USD')),
  payout_details text NOT NULL CHECK (length(payout_details) BETWEEN 5 AND 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  admin_note text,
  payout_reference text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (charge_amount + net_amount = amount)
);
CREATE INDEX withdrawal_requests_user_idx ON public.withdrawal_requests (user_id, created_at DESC);
CREATE INDEX withdrawal_requests_status_idx ON public.withdrawal_requests (status, created_at);
GRANT SELECT ON public.withdrawal_requests TO authenticated;
GRANT ALL ON public.withdrawal_requests TO service_role;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their own withdrawals" ON public.withdrawal_requests FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.wallet_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  txn_ref text NOT NULL UNIQUE DEFAULT ('WAL' || nextval('public.wallet_ref_seq')::text),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('credit', 'withdrawal', 'refund')),
  amount numeric(14,2) NOT NULL CHECK (amount <> 0),
  note text,
  withdrawal_id uuid REFERENCES public.withdrawal_requests(id) ON DELETE RESTRICT,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'withdrawal' AND amount < 0 AND withdrawal_id IS NOT NULL)
      OR (kind = 'refund' AND amount > 0 AND withdrawal_id IS NOT NULL)
      OR (kind = 'credit' AND amount > 0 AND withdrawal_id IS NULL))
);
CREATE INDEX wallet_entries_user_idx ON public.wallet_entries (user_id, created_at DESC);
CREATE UNIQUE INDEX wallet_entries_withdrawal_idx ON public.wallet_entries (withdrawal_id, kind) WHERE withdrawal_id IS NOT NULL;
GRANT SELECT ON public.wallet_entries TO authenticated;
GRANT ALL ON public.wallet_entries TO service_role;
ALTER TABLE public.wallet_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their own wallet entries" ON public.wallet_entries FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE FUNCTION public.get_my_wallet_balance() RETURNS numeric
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT coalesce(sum(amount), 0) FROM public.wallet_entries WHERE user_id = (select auth.uid()) $$;

-- Member asks to withdraw. The amount is held from the wallet straight away.
CREATE FUNCTION public.request_withdrawal(p_amount numeric, p_method text, p_details text) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_details text := trim(coalesce(p_details, ''));
  v_set public.plan_settings%ROWTYPE;
  v_balance numeric;
  v_charge numeric;
  v_net numeric;
  v_id uuid;
  v_txn text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Please log in again'; END IF;
  SELECT * INTO v_set FROM public.plan_settings;
  IF NOT v_set.payouts_live THEN RAISE EXCEPTION 'Withdrawals are not open yet'; END IF;
  IF p_method IS NULL OR p_method NOT IN ('bank', 'upi', 'crypto') THEN RAISE EXCEPTION 'Choose Bank, UPI or Crypto'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 10000000 OR p_amount <> round(p_amount, 2) THEN
    RAISE EXCEPTION 'Enter the amount to withdraw';
  END IF;
  IF length(v_details) < 5 OR length(v_details) > 500 THEN RAISE EXCEPTION 'Enter where we should send your money'; END IF;
  PERFORM 1 FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member account not found'; END IF;
  SELECT coalesce(sum(amount), 0) INTO v_balance FROM public.wallet_entries WHERE user_id = v_uid;
  IF p_amount > v_balance THEN RAISE EXCEPTION 'Your wallet balance is $%', trim_scale(v_balance); END IF;
  v_charge := round(p_amount * v_set.withdrawal_charge_pct / 100, 2);
  v_net := p_amount - v_charge;
  IF v_net <= 0 THEN RAISE EXCEPTION 'This amount is too small to withdraw'; END IF;
  INSERT INTO public.withdrawal_requests (user_id, amount, charge_pct, charge_amount, net_amount, method, usd_inr_rate, payout_amount, payout_currency, payout_details)
  VALUES (v_uid, p_amount, v_set.withdrawal_charge_pct, v_charge, v_net, p_method, v_set.usd_inr_rate,
          CASE WHEN p_method = 'crypto' THEN v_net ELSE round(v_net * v_set.usd_inr_rate, 2) END,
          CASE WHEN p_method = 'crypto' THEN 'USD' ELSE 'INR' END, v_details)
  RETURNING id, txn_ref INTO v_id, v_txn;
  INSERT INTO public.wallet_entries (user_id, kind, amount, withdrawal_id) VALUES (v_uid, 'withdrawal', -p_amount, v_id);
  RETURN v_txn;
END;
$$;

CREATE FUNCTION public.cancel_withdrawal(p_id uuid) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_row public.withdrawal_requests%ROWTYPE;
BEGIN
  UPDATE public.withdrawal_requests SET status = 'cancelled', decided_at = now()
  WHERE id = p_id AND user_id = auth.uid() AND status = 'pending' RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'This withdrawal can no longer be cancelled'; END IF;
  INSERT INTO public.wallet_entries (user_id, kind, amount, withdrawal_id, note)
  VALUES (v_row.user_id, 'refund', v_row.amount, v_row.id, 'Withdrawal cancelled');
END;
$$;

-- Admin pays or rejects a withdrawal. Rejecting returns the held amount to the wallet.
CREATE FUNCTION public.admin_decide_withdrawal(p_id uuid, p_approve boolean, p_note text DEFAULT NULL, p_reference text DEFAULT NULL) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_row public.withdrawal_requests%ROWTYPE;
  v_ref text := trim(coalesce(p_reference, ''));
BEGIN
  IF v_admin IS NULL OR NOT public.has_role(v_admin, 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  IF p_approve IS NULL THEN RAISE EXCEPTION 'Choose approve or reject'; END IF;
  SELECT * INTO v_row FROM public.withdrawal_requests WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
  IF v_row.status <> 'pending' THEN RAISE EXCEPTION 'This withdrawal was already %', v_row.status; END IF;
  IF p_approve THEN
    IF length(v_ref) < 4 OR length(v_ref) > 100 THEN RAISE EXCEPTION 'Enter the UTR or hash of the payment you sent'; END IF;
  ELSE
    INSERT INTO public.wallet_entries (user_id, kind, amount, withdrawal_id, note, created_by)
    VALUES (v_row.user_id, 'refund', v_row.amount, v_row.id, 'Withdrawal rejected', v_admin);
  END IF;
  UPDATE public.withdrawal_requests
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      admin_note = nullif(left(trim(coalesce(p_note, '')), 500), ''),
      payout_reference = CASE WHEN p_approve THEN v_ref ELSE NULL END,
      decided_by = v_admin, decided_at = now()
  WHERE id = p_id;
END;
$$;

-- Admin adds a member's income to their wallet.
CREATE FUNCTION public.admin_credit_wallet(p_member_id text, p_amount numeric, p_note text) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_user uuid;
  v_note text := trim(coalesce(p_note, ''));
  v_txn text;
BEGIN
  IF v_admin IS NULL OR NOT public.has_role(v_admin, 'admin') THEN RAISE EXCEPTION 'Only an admin can do this'; END IF;
  SELECT id INTO v_user FROM public.profiles WHERE member_id = upper(trim(coalesce(p_member_id, '')));
  IF NOT FOUND THEN RAISE EXCEPTION 'No member has this Member ID'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 10000000 OR p_amount <> round(p_amount, 2) THEN
    RAISE EXCEPTION 'Enter the amount to add';
  END IF;
  IF length(v_note) < 3 OR length(v_note) > 300 THEN RAISE EXCEPTION 'Write what this amount is for'; END IF;
  INSERT INTO public.wallet_entries (user_id, kind, amount, note, created_by)
  VALUES (v_user, 'credit', p_amount, v_note, v_admin) RETURNING txn_ref INTO v_txn;
  RETURN v_txn;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_deposit(text, text, numeric, text, text), public.get_my_wallet_balance(),
  public.request_withdrawal(numeric, text, text), public.cancel_withdrawal(uuid),
  public.admin_decide_withdrawal(uuid, boolean, text, text), public.admin_credit_wallet(text, numeric, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_deposit(text, text, numeric, text, text), public.get_my_wallet_balance(),
  public.request_withdrawal(numeric, text, text), public.cancel_withdrawal(uuid),
  public.admin_decide_withdrawal(uuid, boolean, text, text), public.admin_credit_wallet(text, numeric, text) TO authenticated, service_role;