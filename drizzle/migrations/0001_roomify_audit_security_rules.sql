DROP POLICY "Rooms public read" ON public.rooms;
CREATE POLICY "Active rooms public read" ON public.rooms
FOR SELECT TO anon
USING (is_active = true);
CREATE POLICY "Active rooms or admin read" ON public.rooms
FOR SELECT TO authenticated
USING (is_active = true OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  select case
    when _user_id = (select auth.uid()) then
      exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
    when exists (
      select 1 from public.user_roles
      where user_id = (select auth.uid()) and role = 'admin'
    ) then
      exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
    else false
  end
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_status(_booking_id uuid, _status booking_status, _applicant_note text, _admin_note text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare b public.bookings; r public.rooms; s public.settings;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'FORBIDDEN'; end if;
  if _status in ('ditolak', 'perlu_perbaikan') and length(trim(coalesce(_applicant_note, ''))) < 3 then
    raise exception 'NOTE_REQUIRED';
  end if;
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
end
$function$;

CREATE OR REPLACE FUNCTION public.admin_add_maintenance(_room_id uuid, _kind text, _start_date date, _end_date date, _reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare r public.rooms; new_id uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'FORBIDDEN'; end if;
  if _end_date < _start_date then raise exception 'INVALID_DATE_RANGE'; end if;
  if _kind not in ('perbaikan', 'tutup_sementara') then raise exception 'INVALID_MAINTENANCE_KIND'; end if;
  select * into r from public.rooms where id = _room_id for update;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  if exists (
    select 1 from public.bookings b
    where b.room_id = r.id and b.status = 'disetujui'
      and b.booking_date between _start_date and _end_date
  ) then
    raise exception 'MAINTENANCE_CONFLICT';
  end if;
  insert into public.maintenances(room_id, kind, start_date, end_date, reason)
  values (r.id, _kind, _start_date, _end_date, nullif(trim(_reason), ''))
  returning id into new_id;
  return new_id;
end
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_add_maintenance(uuid, text, date, date, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_maintenance(uuid, text, date, date, text) TO authenticated, service_role;