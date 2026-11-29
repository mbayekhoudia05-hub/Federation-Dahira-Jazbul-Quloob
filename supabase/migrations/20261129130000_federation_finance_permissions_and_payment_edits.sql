-- Finance role permissions and safe payment editing for Federation.
alter table public.payment_transactions add column if not exists payment_date date;
update public.payment_transactions set payment_date=coalesce(payment_date,payment_month,current_date) where payment_date is null;
alter table public.payment_transactions alter column payment_date set default current_date;
alter table public.payment_transactions alter column payment_date set not null;

drop policy if exists "Finance managers can manage contributions" on public.contributions;
create policy "Finance managers can manage contributions" on public.contributions
for all to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='finance'))
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='finance'));

drop policy if exists "Finance managers can manage payment transactions" on public.payment_transactions;
create policy "Finance managers can manage payment transactions" on public.payment_transactions
for all to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='finance'))
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='finance'));

drop policy if exists "Finance managers can view members" on public.members;
create policy "Finance managers can view members" on public.members
for select to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='finance'));

create or replace function public.confirm_payment_transaction(p_transaction_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_tx public.payment_transactions%rowtype; v_contribution_id uuid;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','finance')) then
  raise exception 'Action réservée à la gestion financière.';
 end if;
 select * into v_tx from public.payment_transactions where id=p_transaction_id for update;
 if not found then raise exception 'Transaction introuvable.'; end if;
 if v_tx.status='confirmed' then
  select id into v_contribution_id from public.contributions where payment_transaction_id=v_tx.id;
  if v_contribution_id is null then raise exception 'Transaction confirmée sans cotisation liée.'; end if;
  return jsonb_build_object('status','already_confirmed','contribution_id',v_contribution_id);
 end if;
 if v_tx.status<>'pending' then raise exception 'Seules les transactions en attente peuvent être confirmées.'; end if;
 if v_tx.member_id is null or v_tx.amount is null or v_tx.amount<=0 or v_tx.payment_month is null or v_tx.payment_method not in ('wave','orange_money') then
  raise exception 'Informations de paiement invalides.';
 end if;
 select id into v_contribution_id from public.contributions where payment_transaction_id=v_tx.id;
 if v_contribution_id is null then
  insert into public.contributions(member_id,amount,payment_month,payment_date,payment_method,category,status,reference,note,paid_at,payment_transaction_id)
  values(v_tx.member_id,v_tx.amount,v_tx.payment_month,v_tx.payment_date,v_tx.payment_method,v_tx.category,'paid',v_tx.reference,coalesce(v_tx.note,'Paiement confirmé depuis le module Paiements'),now(),v_tx.id)
  returning id into v_contribution_id;
 end if;
 update public.payment_transactions set status='confirmed',confirmed_at=now() where id=v_tx.id and status='pending';
 return jsonb_build_object('status','confirmed','contribution_id',v_contribution_id,'transaction_id',v_tx.id);
end; $$;

create or replace function public.update_payment_record(
 p_record_type text,p_record_id uuid,p_amount numeric,p_payment_month date,p_payment_date date,
 p_payment_method text,p_category text,p_reference text,p_note text
) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_count integer;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','finance')) then
  raise exception 'Action réservée à la gestion financière.';
 end if;
 if p_amount is null or p_amount<=0 or p_payment_month is null or p_payment_date is null then raise exception 'Montant ou date invalide.'; end if;
 if p_payment_method not in ('especes','wave','orange_money') then raise exception 'Mode de paiement invalide.'; end if;
 if p_record_type='contribution' then
  update public.contributions set amount=p_amount,payment_month=p_payment_month,payment_date=p_payment_date,payment_method=p_payment_method,category=p_category,reference=p_reference,note=p_note where id=p_record_id;
  get diagnostics v_count=row_count;
 elsif p_record_type='transaction' then
  update public.payment_transactions set amount=p_amount,payment_month=p_payment_month,payment_date=p_payment_date,payment_method=p_payment_method,category=p_category,reference=p_reference,note=p_note where id=p_record_id;
  get diagnostics v_count=row_count;
  update public.contributions set amount=p_amount,payment_month=p_payment_month,payment_date=p_payment_date,payment_method=p_payment_method,category=p_category,reference=p_reference,note=p_note
   where payment_transaction_id=p_record_id;
 else raise exception 'Type de paiement inconnu.'; end if;
 if v_count=0 then raise exception 'Enregistrement introuvable.'; end if;
 return jsonb_build_object('success',true,'record_type',p_record_type,'record_id',p_record_id);
end; $$;

revoke all on function public.confirm_payment_transaction(uuid) from public,anon;
grant execute on function public.confirm_payment_transaction(uuid) to authenticated;
revoke all on function public.update_payment_record(text,uuid,numeric,date,date,text,text,text,text) from public,anon;
grant execute on function public.update_payment_record(text,uuid,numeric,date,date,text,text,text,text) to authenticated;
