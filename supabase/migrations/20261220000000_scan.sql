-- Étape 4 : limite d'usage du scan d'assiette (aucune photo n'est conservée).
create table public.scan_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count smallint not null default 0,
  primary key (user_id, day)
);
alter table public.scan_usage enable row level security;
-- Aucune policy : table réservée au serveur.

-- Réserve un scan pour la journée. Renvoie false si la limite est atteinte.
create or replace function public.consume_scan(p_user uuid, p_day date, p_limit int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  insert into public.scan_usage as s (user_id, day, count)
  values (p_user, p_day, 1)
  on conflict (user_id, day) do update set count = s.count + 1
    where s.count < p_limit
  returning s.count into n;
  return n is not null;
end;
$$;
revoke all on function public.consume_scan(uuid, date, int) from public, anon, authenticated;
grant execute on function public.consume_scan(uuid, date, int) to service_role;
