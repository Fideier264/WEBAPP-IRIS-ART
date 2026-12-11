-- Allow cancelled / shipped statuses on orders (refunds + merchOne progress).

alter table public.orders drop constraint if exists orders_status_check;

alter table public.orders
  add constraint orders_status_check
  check (status in ('paid', 'ordered', 'failed', 'cancelled', 'shipped'));

comment on column public.orders.status is
  'paid | ordered (merchOne created) | shipped | failed | cancelled (Stripe refund)';
