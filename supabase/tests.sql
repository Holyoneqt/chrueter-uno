-- Tests for schema.sql. Paste into the SQL editor and run: it answers "All checks passed"
-- or stops at the first failure. Everything is rolled back, so no test data is kept.

begin;

create function pg_temp.act_as(visitor integer) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || visitor)::text, true);
$$;

create function pg_temp.check_that(description text, passed boolean) returns void language plpgsql as $$
begin
  if passed is not true then raise exception 'FAILED: %', description; end if;
end;
$$;

create function pg_temp.check_fails(expected text, statement text) returns void language plpgsql as $$
declare
  actual text := 'no error';
begin
  begin
    execute statement;
  exception when others then
    actual := sqlerrm;
  end;
  perform pg_temp.check_that(format('%s: expected %s, got %s', statement, expected, actual), actual = expected);
end;
$$;

do $$
declare
  game jsonb;
  code text;
  mira text;
  jonas text;
  scores text;
begin
  perform set_config('request.jwt.claims', '', true);
  perform pg_temp.check_fails('not-signed-in', $q$select public.create_game('Test', 'blue', 'Mira')$q$);

  perform pg_temp.act_as(1);
  perform pg_temp.check_fails('invalid-color', $q$select public.create_game('Test', 'pink', 'Mira')$q$);
  perform pg_temp.check_fails('invalid-name', $q$select public.create_game(' ', 'blue', 'Mira')$q$);
  game := public.create_game(' Test ', 'blue', 'Mira');
  code := game ->> 'code';
  mira := game #>> '{players,0,id}';
  perform pg_temp.check_that('code format', code ~ '^[A-HJ-NP-Z2-9]{4}$');
  perform pg_temp.check_that('creator', game ->> 'name' = 'Test' and (game ->> 'isCreator')::boolean and game ->> 'myPlayerId' = mira and game -> 'rounds' = '[]');
  perform pg_temp.check_fails('not-enough-players', format('select public.save_round(%L, 1, %L)', code, json_build_object(mira, 0)));

  perform pg_temp.act_as(2);
  perform pg_temp.check_fails('game-not-found', $q$select public.join_game('0000', 'Jonas')$q$);
  perform pg_temp.check_fails('game-not-found', $q$select public.get_game('0000')$q$);
  perform pg_temp.check_fails('name-taken', format('select public.join_game(%L, %L)', code, 'MIRA'));
  perform pg_temp.check_fails('invalid-name', format('select public.join_game(%L, %L)', code, repeat('x', 21)));
  game := public.join_game(lower(code), ' Jonas ');
  jonas := game #>> '{players,1,id}';
  perform pg_temp.check_that('joined', game #>> '{players,1,name}' = 'Jonas' and game ->> 'myPlayerId' = jonas and not (game ->> 'isCreator')::boolean);
  perform pg_temp.check_that('no visitor ids', game::text !~ '00000000-0000|visitor|creator_id');
  perform pg_temp.check_fails('already-joined', format('select public.join_game(%L, %L)', code, 'Jonas 2'));

  scores := json_build_object(mira, 0, jonas, 12);
  perform pg_temp.check_fails('not-creator', format('select public.add_player(%L, %L)', code, 'Oma'));
  perform pg_temp.check_fails('not-creator', format('select public.rename_player(%L, %L, %L)', code, mira, 'X'));
  perform pg_temp.check_fails('not-creator', format('select public.remove_player(%L, %L)', code, mira));
  perform pg_temp.check_fails('not-creator', format('select public.save_round(%L, 1, %L)', code, scores));
  perform pg_temp.check_fails('not-creator', format('select public.update_round(%L, 1, %L)', code, scores));

  perform pg_temp.act_as(1);
  perform public.add_player(code, 'Oma');
  perform pg_temp.check_fails('name-taken', format('select public.rename_player(%L, %L, %L)', code, jonas, 'oma'));
  perform public.rename_player(code, mira::uuid, 'MIRA');
  perform pg_temp.check_fails('creator-not-removable', format('select public.remove_player(%L, %L)', code, mira));
  game := public.remove_player(code, jonas::uuid);
  perform pg_temp.check_that('removed', jsonb_path_query_array(game, '$.players[*].name') = '["MIRA", "Oma"]');
  perform pg_temp.check_fails('player-not-found', format('select public.remove_player(%L, %L)', code, jonas));
  jonas := game #>> '{players,1,id}';
  scores := json_build_object(mira, 0, jonas, 12);

  perform pg_temp.check_fails('invalid-round', format('select public.save_round(%L, 2, %L)', code, scores));
  perform pg_temp.check_fails('invalid-scores', format('select public.save_round(%L, 1, %L)', code, json_build_object(mira, 0)));
  perform pg_temp.check_fails('invalid-scores', format('select public.save_round(%L, 1, %L)', code, json_build_object(mira, 0, jonas, -1)));
  perform pg_temp.check_fails('invalid-scores', format('select public.save_round(%L, 1, %L)', code, json_build_object(mira, 0, jonas, 1.5)));
  perform pg_temp.check_fails('invalid-scores', format('select public.save_round(%L, 1, %L)', code, json_build_object(mira, 0, jonas, '12')));
  for number in 1..10 loop
    game := public.save_round(code, number, scores::jsonb);
  end loop;
  perform pg_temp.check_that('10 rounds', jsonb_array_length(game -> 'rounds') = 10);
  perform pg_temp.check_fails('round-already-saved', format('select public.save_round(%L, 10, %L)', code, scores));
  perform pg_temp.check_fails('invalid-round', format('select public.save_round(%L, 11, %L)', code, scores));
  perform pg_temp.check_fails('round-not-found', format('select public.update_round(%L, 11, %L)', code, scores));
  game := public.update_round(code, 3, json_build_object(mira, 7, jonas, 0, 'other', 5)::jsonb);
  perform pg_temp.check_that('corrected', game #> '{rounds,2,scores}' = json_build_object(mira, 7, jonas, 0)::jsonb);

  perform pg_temp.check_fails('players-locked', format('select public.add_player(%L, %L)', code, 'Late'));
  perform pg_temp.check_fails('players-locked', format('select public.rename_player(%L, %L, %L)', code, mira, 'Late'));
  perform pg_temp.check_fails('players-locked', format('select public.remove_player(%L, %L)', code, jonas));
  perform pg_temp.act_as(3);
  perform pg_temp.check_fails('joining-closed', format('select public.join_game(%L, %L)', code, 'Lea'));
  perform pg_temp.check_that('listed', public.get_games() @> jsonb_build_array(jsonb_build_object('code', code)));

  -- Admin: named in the database, manages and deletes every game.
  perform pg_temp.check_that('visitor is not admin', not public.is_admin());
  perform pg_temp.check_fails('not-admin', format('select public.delete_game(%L)', code));
  perform pg_temp.act_as(1);
  perform pg_temp.check_that('creator manages', (public.get_game(code) ->> 'canManage')::boolean and not (public.get_game(code) ->> 'canDelete')::boolean);
  perform pg_temp.check_fails('not-admin', format('select public.delete_game(%L)', code));
  perform pg_temp.act_as(3);
  perform pg_temp.check_that('visitor only watches', not (public.get_game(code) ->> 'canManage')::boolean);

  delete from private.admins; -- rolled back at the end
  insert into auth.users (id) values ('00000000-0000-0000-0000-000000000009'), ('00000000-0000-0000-0000-000000000008');
  insert into private.admins values ('00000000-0000-0000-0000-000000000009');
  begin
    insert into private.admins values ('00000000-0000-0000-0000-000000000008');
    raise exception 'FAILED: only one admin';
  exception when unique_violation then null;
  end;
  perform pg_temp.act_as(9);
  game := public.get_game(code);
  perform pg_temp.check_that('admin rights', public.is_admin() and (game ->> 'canManage')::boolean
    and (game ->> 'canDelete')::boolean and not (game ->> 'isCreator')::boolean);
  perform pg_temp.check_that('creator is marked', jsonb_path_query_array(game, '$.players[*].isCreator') = '[true, false]');
  game := public.update_round(code, 3, scores::jsonb);
  perform pg_temp.check_that('admin corrects', game #> '{rounds,2,scores}' = scores::jsonb);
  perform pg_temp.check_fails('game-not-found', $q$select public.delete_game('0000')$q$);
  perform public.delete_game(lower(code));
  perform pg_temp.check_fails('game-not-found', format('select public.get_game(%L)', code));
  perform pg_temp.check_that('nothing left', not exists (select from public.players where game_code = code)
    and not exists (select from public.rounds where game_code = code));

  -- Direct access: read only, and never the visitor ids.
  perform pg_temp.check_that('no direct writes', not exists (
    select from unnest(array['anon', 'authenticated']) as r (role_name),
      unnest(array['public.games', 'public.players', 'public.rounds']) as t (table_name)
    where has_table_privilege(role_name, table_name, 'insert, update, delete, truncate')
  ));
  perform pg_temp.check_that('hidden ids', not has_column_privilege('authenticated', 'public.games', 'creator_id', 'select')
    and not has_column_privilege('authenticated', 'public.players', 'visitor_id', 'select')
    and not has_column_privilege('anon', 'public.games', 'creator_id', 'select')
    and not has_column_privilege('anon', 'public.players', 'visitor_id', 'select'));
  perform pg_temp.check_that('anon only reads', has_function_privilege('anon', 'public.get_games()', 'execute')
    and not has_function_privilege('anon', 'public.create_game(text, text, text)', 'execute')
    and not has_function_privilege('anon', 'public.delete_game(text)', 'execute'));
  perform pg_temp.check_that('admins are out of reach', not has_schema_privilege('anon', 'private', 'usage')
    and not has_schema_privilege('authenticated', 'private', 'usage')
    and not has_table_privilege('authenticated', 'private.admins', 'select, insert, update, delete'));
end;
$$;

select 'All checks passed' as result;

rollback;
