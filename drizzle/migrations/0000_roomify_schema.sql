
create extension if not exists btree_gist;
create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('admin');
create type public.booking_status as enum ('menunggu','disetujui','ditolak','dibatalkan','selesai','perlu_perbaikan');
create type public.requester_type as enum ('mahasiswa','dosen','staf','organisasi');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Own roles readable" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  location text not null,
  capacity int not null check (capacity > 0),
  facilities text[] not null default '{}',
  photo_url text,
  description text,
  open_time time not null default '07:00',
  close_time time not null default '21:00',
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.rooms to anon, authenticated;
grant insert, update, delete on public.rooms to authenticated;
grant all on public.rooms to service_role;
alter table public.rooms enable row level security;
create policy "Rooms public read" on public.rooms for select to anon, authenticated using (true);
create policy "Admin insert rooms" on public.rooms for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin update rooms" on public.rooms for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin delete rooms" on public.rooms for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create table public.maintenances (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  kind text not null default 'perbaikan',
  start_date date not null,
  end_date date not null,
  reason text,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index on public.maintenances(room_id);
grant select on public.maintenances to anon, authenticated;
grant insert, update, delete on public.maintenances to authenticated;
grant all on public.maintenances to service_role;
alter table public.maintenances enable row level security;
create policy "Maint public read" on public.maintenances for select to anon, authenticated using (true);
create policy "Admin insert maint" on public.maintenances for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin update maint" on public.maintenances for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin delete maint" on public.maintenances for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create table public.settings (
  id int primary key default 1 check (id = 1),
  default_open_time time not null default '07:00',
  default_close_time time not null default '21:00',
  max_duration_minutes int not null default 480,
  buffer_minutes int not null default 15,
  min_lead_hours int not null default 24,
  holidays date[] not null default '{}',
  cancellation_policy text not null default 'Pembatalan dapat diajukan kepada admin paling lambat 1 hari sebelum penggunaan.',
  updated_at timestamptz not null default now()
);
grant select on public.settings to anon, authenticated;
grant update on public.settings to authenticated;
grant all on public.settings to service_role;
alter table public.settings enable row level security;
create policy "Settings public read" on public.settings for select to anon, authenticated using (true);
create policy "Admin update settings" on public.settings for update to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
insert into public.settings(id) values (1);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  ticket_hash text not null unique,
  ticket_hint text not null,
  requester_type requester_type not null,
  full_name text not null,
  nim text,
  faculty text,
  study_program text,
  cohort text,
  work_unit text,
  organization_name text,
  activity_name text not null,
  purpose text not null,
  room_id uuid not null references public.rooms(id),
  participants int not null check (participants > 0),
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  status booking_status not null default 'menunggu',
  admin_note text,
  applicant_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  constraint no_double_approved exclude using gist (
    room_id with =,
    tsrange(booking_date + start_time, booking_date + end_time) with &&
  ) where (status = 'disetujui')
);
create index on public.bookings(room_id, booking_date);
create index on public.bookings(status);
create index on public.bookings(created_at desc);
grant select, update on public.bookings to authenticated;
grant all on public.bookings to service_role;
alter table public.bookings enable row level security;
create policy "Admin read bookings" on public.bookings for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create table public.booking_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  from_status booking_status,
  to_status booking_status not null,
  note text,
  changed_by uuid,
  created_at timestamptz not null default now()
);
create index on public.booking_history(booking_id);
grant select on public.booking_history to authenticated;
grant all on public.booking_history to service_role;
alter table public.booking_history enable row level security;
create policy "Admin read history" on public.booking_history for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_logs(created_at desc);
grant select, insert on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "Admin read logs" on public.audit_logs for select to authenticated using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin write logs" on public.audit_logs for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')) and actor_id = (select auth.uid()));

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);
grant all on public.rate_limits to service_role;
alter table public.rate_limits enable row level security;

create or replace function public.audit_change()
returns trigger language plpgsql security definer set search_path = public
as $$ begin
  insert into public.audit_logs(actor_id, action, entity, details)
  values (auth.uid(), lower(tg_op), tg_table_name,
    jsonb_build_object('id', coalesce((case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id',''),
                       'name', (case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'name'));
  return null;
end $$;
create trigger audit_rooms after insert or update or delete on public.rooms for each row execute function public.audit_change();
create trigger audit_maint after insert or update or delete on public.maintenances for each row execute function public.audit_change();
create trigger audit_settings after update on public.settings for each row execute function public.audit_change();

create or replace function public.public_schedule(_from date, _to date)
returns table(room_id uuid, booking_date date, start_time time, end_time time, status booking_status)
language sql stable security definer set search_path = public
as $$
  select b.room_id, b.booking_date, b.start_time, b.end_time, b.status
  from public.bookings b
  where b.booking_date between _from and _to and b.status in ('menunggu','disetujui')
    and _to - _from <= 62
$$;
grant execute on function public.public_schedule(date, date) to anon, authenticated;

create or replace function public.hit_rate_limit(_key text, _window_seconds int, _max int)
returns boolean language plpgsql security definer set search_path = public
as $$ declare ws timestamptz; n int; begin
  ws := to_timestamp(floor(extract(epoch from now()) / _window_seconds) * _window_seconds);
  insert into public.rate_limits(key, window_start) values (_key, ws)
  on conflict (key, window_start) do update set hits = rate_limits.hits + 1
  returning hits into n;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return n <= _max;
end $$;
revoke execute on function public.hit_rate_limit(text,int,int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text,int,int) to service_role;

create or replace function public.submit_booking(p jsonb)
returns text language plpgsql security definer set search_path = public, extensions
as $$ declare
  r public.rooms; s public.settings; code text; d date; st time; et time; ppl int; today date;
begin
  select * into s from public.settings where id = 1;
  select * into r from public.rooms where id = (p->>'room_id')::uuid;
  if r.id is null or not r.is_active then raise exception 'ROOM_UNAVAILABLE'; end if;
  d := (p->>'booking_date')::date; st := (p->>'start_time')::time; et := (p->>'end_time')::time; ppl := (p->>'participants')::int;
  today := (now() at time zone 'Asia/Jakarta')::date;
  if d < today then raise exception 'DATE_PAST'; end if;
  if (d + st) < (now() at time zone 'Asia/Jakarta') + make_interval(hours => s.min_lead_hours) then raise exception 'LEAD_TIME'; end if;
  if et <= st then raise exception 'TIME_ORDER'; end if;
  if st < r.open_time or et > r.close_time then raise exception 'OUTSIDE_HOURS'; end if;
  if extract(epoch from (et - st)) / 60 > s.max_duration_minutes then raise exception 'TOO_LONG'; end if;
  if ppl > r.capacity then raise exception 'OVER_CAPACITY'; end if;
  if d = any(s.holidays) then raise exception 'HOLIDAY'; end if;
  if exists (select 1 from public.maintenances m where m.room_id = r.id and d between m.start_date and m.end_date) then raise exception 'MAINTENANCE'; end if;
  if exists (select 1 from public.bookings b where b.room_id = r.id and b.status = 'disetujui' and b.booking_date = d
             and b.start_time < et + make_interval(mins => s.buffer_minutes) and b.end_time + make_interval(mins => s.buffer_minutes) > st) then raise exception 'SLOT_TAKEN'; end if;
  code := 'RMF-' || upper(encode(gen_random_bytes(16), 'hex'));
  insert into public.bookings(ticket_hash, ticket_hint, requester_type, full_name, nim, faculty, study_program, cohort, work_unit, organization_name,
    activity_name, purpose, room_id, participants, booking_date, start_time, end_time)
  values (encode(digest(code, 'sha256'), 'hex'), right(code, 4), (p->>'requester_type')::requester_type, p->>'full_name', nullif(p->>'nim',''),
    nullif(p->>'faculty',''), nullif(p->>'study_program',''), nullif(p->>'cohort',''), nullif(p->>'work_unit',''), nullif(p->>'organization_name',''),
    p->>'activity_name', p->>'purpose', r.id, ppl, d, st, et);
  insert into public.booking_history(booking_id, to_status, note)
    select id, 'menunggu', 'Pengajuan dibuat' from public.bookings where ticket_hash = encode(digest(code, 'sha256'), 'hex');
  return code;
end $$;
revoke execute on function public.submit_booking(jsonb) from public, anon, authenticated;
grant execute on function public.submit_booking(jsonb) to service_role;

create or replace function public.check_booking(_code text)
returns table(status booking_status, room_name text, booking_date date, start_time time, end_time time, activity_name text, applicant_note text, created_at timestamptz)
language sql stable security definer set search_path = public, extensions
as $$
  select b.status, r.name, b.booking_date, b.start_time, b.end_time, b.activity_name, b.applicant_note, b.created_at
  from public.bookings b join public.rooms r on r.id = b.room_id
  where b.ticket_hash = encode(digest(upper(trim(_code)), 'sha256'), 'hex')
$$;
revoke execute on function public.check_booking(text) from public, anon, authenticated;
grant execute on function public.check_booking(text) to service_role;

create or replace function public.admin_set_status(_booking_id uuid, _status booking_status, _applicant_note text, _admin_note text)
returns void language plpgsql security definer set search_path = public
as $$ declare b public.bookings; r public.rooms; s public.settings; begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'FORBIDDEN'; end if;
  select * into b from public.bookings where id = _booking_id for update;
  if b.id is null then raise exception 'NOT_FOUND'; end if;
  if _status = 'disetujui' then
    select * into r from public.rooms where id = b.room_id for update;
    select * into s from public.settings where id = 1;
    if not r.is_active then raise exception 'ROOM_UNAVAILABLE'; end if;
    if b.participants > r.capacity then raise exception 'OVER_CAPACITY'; end if;
    if b.start_time < r.open_time or b.end_time > r.close_time then raise exception 'OUTSIDE_HOURS'; end if;
    if exists (select 1 from public.maintenances m where m.room_id = r.id and b.booking_date between m.start_date and m.end_date) then raise exception 'MAINTENANCE'; end if;
    if exists (select 1 from public.bookings o where o.id <> b.id and o.room_id = r.id and o.status = 'disetujui' and o.booking_date = b.booking_date
               and o.start_time < b.end_time + make_interval(mins => s.buffer_minutes) and o.end_time + make_interval(mins => s.buffer_minutes) > b.start_time) then raise exception 'SLOT_TAKEN'; end if;
  end if;
  update public.bookings set status = _status, applicant_note = coalesce(_applicant_note, applicant_note),
    admin_note = coalesce(_admin_note, admin_note), updated_at = now() where id = b.id;
  insert into public.booking_history(booking_id, from_status, to_status, note, changed_by) values (b.id, b.status, _status, _applicant_note, auth.uid());
  insert into public.audit_logs(actor_id, action, entity, details) values (auth.uid(), 'status:' || _status, 'bookings', jsonb_build_object('id', b.id, 'hint', b.ticket_hint));
end $$;
revoke execute on function public.admin_set_status(uuid, booking_status, text, text) from public, anon;
grant execute on function public.admin_set_status(uuid, booking_status, text, text) to authenticated, service_role;

create policy "Admin upload room photos" on storage.objects for insert to authenticated with check (bucket_id = 'room-photos' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin update room photos" on storage.objects for update to authenticated using (bucket_id = 'room-photos' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin delete room photos" on storage.objects for delete to authenticated using (bucket_id = 'room-photos' and (select public.has_role((select auth.uid()), 'admin')));

insert into public.rooms (name, category, location, capacity, facilities, photo_url, description, open_time, close_time, is_active, is_demo) values
  ('[DEMO] Ruang Kelas A-201', 'Ruang Kelas', 'Gedung A Lantai 2', 40, array['Proyektor','AC','Papan Tulis','Wi-Fi'], '/images/rooms/classroom.jpg', 'Ruang kelas reguler untuk perkuliahan dan diskusi kelompok (data demo).', '07:00', '21:00', true, true),
  ('[DEMO] Ruang Rapat Senat', 'Ruang Rapat', 'Gedung Rektorat Lantai 3', 24, array['Smart TV','AC','Wi-Fi','Sound System'], '/images/rooms/meeting.jpg', 'Ruang rapat formal untuk koordinasi pimpinan, dosen, dan unit kerja (data demo).', '07:30', '20:00', true, true),
  ('[DEMO] Auditorium Utama', 'Auditorium', 'Gedung Serbaguna Lantai 1', 250, array['Panggung','Sound System','Proyektor','AC','Mikrofon'], '/images/rooms/auditorium.jpg', 'Auditorium berkapasitas besar untuk seminar nasional dan acara kampus (data demo).', '07:00', '21:00', true, true),
  ('[DEMO] Lab Komputer Terpadu 1', 'Laboratorium', 'Gedung B Lantai 1', 35, array['35 Unit PC','Proyektor','AC','Wi-Fi'], '/images/rooms/lab.jpg', 'Laboratorium komputer untuk praktikum dan pelatihan perangkat lunak (data demo).', '07:30', '19:00', true, true),
  ('[DEMO] Ruang Seminar C-102', 'Ruang Seminar', 'Gedung C Lantai 1', 80, array['Proyektor','Sound System','AC','Wi-Fi','Podium'], '/images/rooms/classroom.jpg', 'Ruang seminar menengah untuk kuliah tamu dan presentasi tugas akhir (data demo).', '07:00', '21:00', true, true),
  ('[DEMO] Aula Mahasiswa', 'Aula', 'Gedung Kemahasiswaan Lantai 1', 150, array['Sound System','Proyektor','AC','Kursi Lipat'], '/images/rooms/auditorium.jpg', 'Aula serbaguna untuk kegiatan organisasi dan kemahasiswaan (data demo).', '07:00', '21:00', true, true);
