-- Chrüter Uno database. Run once in the SQL editor of a new Supabase project.
--
-- Everyone can read games. All changes go through the functions below, which
-- enforce the rules in docs/product.md. A broken rule raises an error whose
-- message is the code that js/services/api.js passes on, such as 'name-taken'.

begin;

-- Tables ---------------------------------------------------------------------

create table public.games (
  code text primary key,
  name text not null,
  color text not null check (color in ('red', 'yellow', 'green', 'blue')),
  creator_id uuid not null,
  created_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  game_code text not null references public.games (code) on delete cascade,
  name text not null,
  visitor_id uuid, -- null for players the creator added
  position bigint generated always as identity,
  unique (game_code, visitor_id)
);

create unique index players_name_key on public.players (game_code, lower(name));

create table public.rounds (
  game_code text not null references public.games (code) on delete cascade,
  number integer not null check (number between 1 and 10),
  scores jsonb not null, -- player id -> score
  primary key (game_code, number)
);

-- Access ---------------------------------------------------------------------
-- Read only, and without the visitor ids. There are no policies for writing.

alter table public.games enable row level security;
alter table public.players enable row level security;
alter table public.rounds enable row level security;

create policy "Everyone can read games" on public.games for select using (true);
create policy "Everyone can read players" on public.players for select using (true);
create policy "Everyone can read rounds" on public.rounds for select using (true);

revoke all on public.games, public.players, public.rounds from anon, authenticated;
grant select (code, name, color, created_at) on public.games to anon, authenticated;
grant select (id, game_code, name, position) on public.players to anon, authenticated;
grant select (game_code, number, scores) on public.rounds to anon, authenticated;

alter publication supabase_realtime add table public.games, public.players, public.rounds;

-- Helpers --------------------------------------------------------------------
-- The private schema can't be reached through the API.

create schema private;

-- The owner of the Supabase project. Nothing in the API can write here, so only someone who
-- can open the project's SQL editor can name the admin; see docs/architecture.md.
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- There can be only one.
create unique index admins_single_row on private.admins ((true));

alter table private.admins enable row level security;
revoke all on private.admins from public, anon, authenticated;

create function private.fail(error_code text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using message = error_code;
end;
$$;

create function private.require_visitor() returns uuid
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then perform private.fail('not-signed-in'); end if;
  return auth.uid();
end;
$$;

-- Finds a game and locks it, so that two changes can't overlap.
create function private.lock_game(p_code text) returns public.games
language plpgsql set search_path = '' as $$
declare
  game public.games;
begin
  select * into game from public.games where code = upper(trim(p_code)) for update;
  if not found then perform private.fail('game-not-found'); end if;
  return game;
end;
$$;

create function private.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select exists (select from private.admins where user_id = auth.uid());
$$;

-- For changes that only the creator and the admin may make.
create function private.lock_own_game(p_code text) returns public.games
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

create function private.has_started(p_code text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select from public.rounds where game_code = p_code);
$$;

create function private.clean_name(p_name text, max_length integer) returns text
language plpgsql set search_path = '' as $$
declare
  cleaned text := trim(coalesce(p_name, ''));
begin
  if char_length(cleaned) not between 1 and max_length then
    perform private.fail('invalid-name');
  end if;
  return cleaned;
end;
$$;

-- own_id is the player being renamed, whose current name doesn't count as taken.
create function private.clean_player_name(p_code text, p_name text, own_id uuid default null)
returns text
language plpgsql set search_path = '' as $$
declare
  cleaned text := private.clean_name(p_name, 20);
begin
  if exists (
    select from public.players
    where game_code = p_code and lower(name) = lower(cleaned) and id is distinct from own_id
  ) then
    perform private.fail('name-taken');
  end if;
  return cleaned;
end;
$$;

-- Keeps exactly one whole number of 0 or more for every player of the game.
create function private.clean_scores(p_code text, p_scores jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  cleaned jsonb := '{}';
  player_id uuid;
  score numeric;
begin
  for player_id in select id from public.players where game_code = p_code loop
    if jsonb_typeof(p_scores -> player_id::text) is distinct from 'number' then
      perform private.fail('invalid-scores');
    end if;
    score := (p_scores ->> player_id::text)::numeric;
    if score < 0 or score <> trunc(score) or score > 9007199254740991 then
      perform private.fail('invalid-scores');
    end if;
    cleaned := cleaned || jsonb_build_object(player_id::text, trunc(score));
  end loop;
  return cleaned;
end;
$$;

-- The game as views see it; the format is described in docs/product.md.
create function private.game_json(p_code text) returns jsonb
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

-- API: reading ---------------------------------------------------------------

create function public.get_games() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.game_json(code) order by created_at desc), '[]')
  from public.games;
$$;

create function public.get_game(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  game jsonb := private.game_json(upper(trim(p_code)));
begin
  if game is null then perform private.fail('game-not-found'); end if;
  return game;
end;
$$;

-- API: games and players -----------------------------------------------------

create function public.create_game(p_name text, p_color text, p_player_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  -- 32 characters, without I, O, 0 and 1, which are easy to misread.
  characters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  visitor uuid := private.require_visitor();
  game_name text := private.clean_name(p_name, 40);
  player_name text := private.clean_name(p_player_name, 20);
  new_code text;
begin
  if p_color is null or p_color not in ('red', 'yellow', 'green', 'blue') then
    perform private.fail('invalid-color');
  end if;

  loop
    select string_agg(substr(characters, 1 + floor(random() * 32)::integer, 1), '')
    into new_code
    from generate_series(1, 4);

    insert into public.games (code, name, color, creator_id)
    values (new_code, game_name, p_color, visitor)
    on conflict do nothing;
    exit when found;
  end loop;

  insert into public.players (game_code, name, visitor_id)
  values (new_code, player_name, visitor);
  return private.game_json(new_code);
end;
$$;

create function public.join_game(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  visitor uuid := private.require_visitor();
  game public.games := private.lock_game(p_code);
begin
  if exists (select from public.players where game_code = game.code and visitor_id = visitor) then
    perform private.fail('already-joined');
  end if;
  if private.has_started(game.code) then perform private.fail('joining-closed'); end if;

  insert into public.players (game_code, name, visitor_id)
  values (game.code, private.clean_player_name(game.code, p_name), visitor);
  return private.game_json(game.code);
end;
$$;

create function public.add_player(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  game public.games := private.lock_own_game(p_code);
begin
  if private.has_started(game.code) then perform private.fail('players-locked'); end if;

  insert into public.players (game_code, name)
  values (game.code, private.clean_player_name(game.code, p_name));
  return private.game_json(game.code);
end;
$$;

create function public.rename_player(p_code text, p_player_id uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  game public.games := private.lock_own_game(p_code);
begin
  if private.has_started(game.code) then perform private.fail('players-locked'); end if;

  update public.players
  set name = private.clean_player_name(game.code, p_name, p_player_id)
  where game_code = game.code and id = p_player_id;
  if not found then perform private.fail('player-not-found'); end if;
  return private.game_json(game.code);
end;
$$;

create function public.remove_player(p_code text, p_player_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  game public.games := private.lock_own_game(p_code);
begin
  if private.has_started(game.code) then perform private.fail('players-locked'); end if;
  if exists (
    select from public.players
    where game_code = game.code and id = p_player_id and visitor_id = game.creator_id
  ) then
    perform private.fail('creator-not-removable');
  end if;

  delete from public.players where game_code = game.code and id = p_player_id;
  if not found then perform private.fail('player-not-found'); end if;
  return private.game_json(game.code);
end;
$$;

-- API: rounds ----------------------------------------------------------------

create function public.save_round(p_code text, p_number integer, p_scores jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  game public.games := private.lock_own_game(p_code);
  played integer := (select count(*) from public.rounds where game_code = game.code);
begin
  if exists (select from public.rounds where game_code = game.code and number = p_number) then
    perform private.fail('round-already-saved');
  end if;
  if p_number is distinct from played + 1 or p_number > 10 then
    perform private.fail('invalid-round');
  end if;
  if (select count(*) from public.players where game_code = game.code) < 2 then
    perform private.fail('not-enough-players');
  end if;

  insert into public.rounds (game_code, number, scores)
  values (game.code, p_number, private.clean_scores(game.code, p_scores));
  return private.game_json(game.code);
end;
$$;

create function public.update_round(p_code text, p_number integer, p_scores jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  game public.games := private.lock_own_game(p_code);
begin
  update public.rounds
  set scores = private.clean_scores(game.code, p_scores)
  where game_code = game.code and number = p_number;
  if not found then perform private.fail('round-not-found'); end if;
  return private.game_json(game.code);
end;
$$;

-- API: admin -----------------------------------------------------------------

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

-- Who may call what: everyone can read, signed-in visitors can change things.

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.get_games(), public.get_game(text) to anon, authenticated;
grant execute on function
  public.create_game(text, text, text),
  public.join_game(text, text),
  public.add_player(text, text),
  public.rename_player(text, uuid, text),
  public.remove_player(text, uuid),
  public.save_round(text, integer, jsonb),
  public.update_round(text, integer, jsonb),
  public.is_admin(),
  public.delete_game(text)
to authenticated;

commit;
