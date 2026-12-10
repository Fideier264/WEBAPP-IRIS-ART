-- Customer orders after Stripe checkout (in-app Orders + digital download).

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text not null unique,
  stripe_event_id text null,
  user_id uuid null references auth.users (id) on delete set null,
  email text not null,
  product_sku text not null default '',
  product_label text not null default '',
  template_id text not null default '',
  amount_cents integer null,
  currency text not null default 'eur',
  status text not null default 'paid'
    check (status in ('paid', 'ordered', 'failed')),
  print_file_url text null,
  print_storage_path text null,
  merchone_order_id text null,
  shipping jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_id_created_at_idx
  on public.orders (user_id, created_at desc);

create index if not exists orders_email_lower_idx
  on public.orders (lower(email));

comment on table public.orders is
  'IrisART purchases: Stripe session + print file for in-app Orders / digital download.';

alter table public.orders enable row level security;

-- Authenticated users can read their own linked orders.
create policy orders_select_own
  on public.orders
  for select
  to authenticated
  using (auth.uid() = user_id);

-- No client insert/update/delete — webhook (service role) only.

-- Attach guest orders to the signed-in user when email matches.
create or replace function public.claim_my_orders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  user_email text;
  n integer := 0;
begin
  if uid is null then
    return 0;
  end if;

  select nullif(lower(trim(u.email)), '')
    into user_email
  from auth.users u
  where u.id = uid;

  if user_email is null then
    return 0;
  end if;

  update public.orders o
  set
    user_id = uid,
    updated_at = now()
  where o.user_id is null
    and lower(trim(o.email)) = user_email;

  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.claim_my_orders() from public;
grant execute on function public.claim_my_orders() to authenticated;

comment on function public.claim_my_orders() is
  'Links guest checkout rows to auth.uid() when shipping email matches the account email.';
