CREATE INDEX income_claims_type_idx ON public.income_claims (income_type);
CREATE INDEX income_lines_type_idx ON public.income_lines (income_type);
CREATE INDEX income_lines_brokerage_closing_idx ON public.income_lines (brokerage_closing_id);