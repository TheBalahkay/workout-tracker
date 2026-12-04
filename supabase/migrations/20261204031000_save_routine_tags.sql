-- save_routine now also stores tags (payload.tags: text[]). Omitting tags keeps the existing ones.
create or replace function public.save_routine(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile uuid := private.current_profile_id();
  v_routine uuid := coalesce((payload ->> 'id')::uuid, gen_random_uuid());
  v_tags    text[] := case
    when payload ? 'tags' then array(select lower(trim(t)) from jsonb_array_elements_text(payload -> 'tags') t where trim(t) <> '')
    else null
  end;
  v_item    jsonb;
  v_pos     smallint := 0;
begin
  if v_profile is null then
    raise exception 'Only members can save routines.';
  end if;

  insert into public.routines (id, owner_id, name, notes, forked_from, tags)
  values (
    v_routine,
    v_profile,
    trim(payload ->> 'name'),
    nullif(payload ->> 'notes', ''),
    nullif(payload ->> 'forked_from', '')::uuid,
    coalesce(v_tags, '{}')
  )
  on conflict (id) do update set
    name  = excluded.name,
    notes = excluded.notes,
    tags  = coalesce(v_tags, public.routines.tags);

  delete from public.routine_items where routine_id = v_routine;

  for v_item in select value from jsonb_array_elements(coalesce(payload -> 'items', '[]'::jsonb))
  loop
    v_pos := v_pos + 1;
    insert into public.routine_items
      (routine_id, owner_id, position, exercise_id, set_count, target_reps, superset_group)
    values (
      v_routine,
      v_profile,
      v_pos,
      (v_item ->> 'exercise_id')::bigint,
      coalesce((v_item ->> 'set_count')::smallint, 2),
      (v_item ->> 'target_reps')::smallint,
      (v_item ->> 'superset_group')::smallint
    );
  end loop;

  return v_routine;
end;
$$;
