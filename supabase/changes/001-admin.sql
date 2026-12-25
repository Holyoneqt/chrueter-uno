-- Adds the admin to a database that was set up before 2026-12-25. Run once in the SQL editor.
-- New projects don't need it: schema.sql already includes it.
-- Run it before publishing the app version that uses it. The older version keeps working.

begin;

-- The owner of the Supabase project. Nothing in the API can write here, so only someone who
-- can open the project's SQL editor can name the admin; see docs/architecture.md.
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- There can be only one.
create unique index admins_single_row on private.admins ((true));

alter table private.admins enable row level security;
revoke all on private.admins from public, anon, authenticated;

create function private.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select exists (select from private.admins where user_id = auth.uid());
$$;

create or replace function private.lock_own_game(p_code text) returns public.games
language plpgsql set search_path = '' as $$
declare
  game public.games := private.lock_game(p_code);
begin
  if game.creator_id is distinct from auth.uid() and not private.is_admin() then
    perform private.fail('not-creator');
  end if;
  return game;
end;
$$;

create or replace function private.game_json(p_code text) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'code', game.code,
    'name', game.name,
    'color', game.color,
    'isCreator', coalesce(game.creator_id = auth.uid(), false),
    'canManage', coalesce(game.creator_id = auth.uid(), false) or private.is_admin(),
    'canDelete', private.is_admin(),
    'myPlayerId', (
      select id from public.players
      where game_code = game.code and visitor_id = auth.uid()
    ),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id,
        'name', name,
        'isCreator', coalesce(visitor_id = game.creator_id, false)
      ) order by position), '[]')
      from public.players where game_code = game.code
    ),
    'rounds', (
      select coalesce(jsonb_agg(jsonb_build_object('number', number, 'scores', scores) order by number), '[]')
      from public.rounds where game_code = game.code
    )
  )
  from public.games as game
  where game.code = p_code;
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin();
$$;

create function public.delete_game(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  game public.games := private.lock_game(p_code);
begin
  if not private.is_admin() then perform private.fail('not-admin'); end if;
  delete from public.games where code = game.code; -- its players and rounds go with it
end;
$$;

revoke execute on function public.is_admin(), public.delete_game(text) from public, anon, authenticated;
grant execute on function public.is_admin(), public.delete_game(text) to authenticated;

commit;
