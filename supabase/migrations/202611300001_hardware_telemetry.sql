-- Session-scoped, durable telemetry for the field hardware simulators.
create table if not exists public.hardware_telemetry (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  stream text not null check (stream in ('mavlink', 'nmea', 'wokwi')),
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists hardware_telemetry_session_stream_created_idx
  on public.hardware_telemetry (session_id, stream, created_at desc);

alter table public.hardware_telemetry enable row level security;
revoke all on public.hardware_telemetry from anon, authenticated;

create or replace function public.trim_hardware_telemetry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.hardware_telemetry
  where session_id = new.session_id
    and stream = new.stream
    and (
      created_at < now() - interval '30 days'
      or id in (
        select id
        from public.hardware_telemetry
        where session_id = new.session_id and stream = new.stream
        order by created_at desc, id desc
        offset 80
      )
    );
  return new;
end;
$$;

revoke all on function public.trim_hardware_telemetry() from public, anon, authenticated;

drop trigger if exists hardware_telemetry_trim_after_insert on public.hardware_telemetry;
create trigger hardware_telemetry_trim_after_insert
after insert on public.hardware_telemetry
for each row execute function public.trim_hardware_telemetry();

create or replace function public.read_hardware_telemetry(
  p_stream text,
  p_session_id uuid,
  p_limit integer default 40
)
returns table(payload jsonb)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_stream is null or p_stream not in ('mavlink', 'nmea', 'wokwi') or p_session_id is null then
    raise exception 'Invalid telemetry scope' using errcode = '22023';
  end if;
  return query
    select t.payload
    from public.hardware_telemetry as t
    where t.stream = p_stream and t.session_id = p_session_id
    order by t.created_at desc, t.id desc
    limit least(greatest(coalesce(p_limit, 40), 1), 80);
end;
$$;

create or replace function public.append_hardware_telemetry(
  p_stream text,
  p_session_id uuid,
  p_payload jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_stream is null or p_stream not in ('mavlink', 'nmea', 'wokwi') or p_session_id is null
    or p_payload is null
    or jsonb_typeof(p_payload) <> 'object'
    or octet_length(p_payload::text) > 8192 then
    raise exception 'Invalid telemetry payload' using errcode = '22023';
  end if;
  insert into public.hardware_telemetry (stream, session_id, payload)
  values (p_stream, p_session_id, p_payload);
end;
$$;

create or replace function public.append_hardware_telemetry_batch(
  p_stream text,
  p_session_id uuid,
  p_payloads jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_stream is null or p_stream not in ('mavlink', 'nmea', 'wokwi') or p_session_id is null
    or p_payloads is null
    or jsonb_typeof(p_payloads) <> 'array'
    or jsonb_array_length(p_payloads) < 1
    or jsonb_array_length(p_payloads) > 20
    or exists (
      select 1 from jsonb_array_elements(p_payloads) as items(payload)
      where jsonb_typeof(items.payload) <> 'object' or octet_length(items.payload::text) > 8192
    ) then
    raise exception 'Invalid telemetry batch' using errcode = '22023';
  end if;
  insert into public.hardware_telemetry (stream, session_id, payload)
  select p_stream, p_session_id, items.payload
  from jsonb_array_elements(p_payloads) as items(payload);
end;
$$;

create or replace function public.clear_hardware_telemetry(
  p_stream text,
  p_session_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_stream is null or p_stream not in ('mavlink', 'nmea', 'wokwi') or p_session_id is null then
    raise exception 'Invalid telemetry scope' using errcode = '22023';
  end if;
  delete from public.hardware_telemetry
  where stream = p_stream and session_id = p_session_id;
end;
$$;

revoke all on function public.read_hardware_telemetry(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.append_hardware_telemetry(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.append_hardware_telemetry_batch(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.clear_hardware_telemetry(text, uuid) from public, anon, authenticated;
grant execute on function public.read_hardware_telemetry(text, uuid, integer) to anon, authenticated;
grant execute on function public.append_hardware_telemetry(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.append_hardware_telemetry_batch(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.clear_hardware_telemetry(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
