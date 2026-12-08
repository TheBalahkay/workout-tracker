-- Default secondary measurement for cardio ('min') exercises. Any entry can still switch
-- between steps and floors, or between mi / km / m.
alter table public.exercises add column cardio_metric text
  check (cardio_metric in ('steps', 'floors', 'mi', 'km', 'm', 'calories'));

update public.exercises set cardio_metric = v.metric
from (values
  ('stair climber', 'steps'), ('incline walk', 'mi'), ('run', 'mi'), ('bike', 'mi'),
  ('rowing machine', 'm'), ('sled push', 'm'), ('hiit / circuit', 'calories')
) as v(name, metric)
where lower(exercises.name) = v.name;
