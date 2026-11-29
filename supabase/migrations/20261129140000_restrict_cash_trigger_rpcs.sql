-- Trigger-only SECURITY DEFINER functions must not be callable through the Data API.
revoke all on function public.log_cash_record_change() from public, anon, authenticated;
revoke all on function public.sync_paid_contribution_to_cash() from public, anon, authenticated;
