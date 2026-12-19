-- HORMYX étape 6 : limite d'usage du coach IA.
-- Les conversations ne sont PAS stockées sur le serveur (elles restent sur le téléphone).
create table public.coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count smallint not null default 0,
  primary key (user_id, day)
);
alter table public.coach_usage enable row level security;
-- Aucune policy : table réservée au serveur.

-- Réserve un message pour la journée. Renvoie le nombre restant, ou -1 si la limite est atteinte.
create or replace function public.consume_coach(p_user uuid, p_day date, p_limit int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  insert into public.coach_usage as c (user_id, day, count)
  values (p_user, p_day, 1)
  on conflict (user_id, day) do update set count = c.count + 1
    where c.count < p_limit
  returning c.count into n;
  if n is null then
    return -1;
  end if;
  return p_limit - n;
end;
$$;
revoke all on function public.consume_coach(uuid, date, int) from public, anon, authenticated;
grant execute on function public.consume_coach(uuid, date, int) to service_role;
