-- HBAB Partner Network: database setup for Supabase.
-- Paste this whole file into Supabase > SQL Editor and press Run.
-- It is safe to run on a new, empty project.

-- ---------- Profiles ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text not null default '',
  role        text not null default 'student' check (role in ('student','partner','mentor','board')),
  org         text not null default '',
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at  timestamptz not null default now()
);

-- Helper checks used by the privacy rules. security definer so they can read profiles
-- without being blocked by the profiles rules themselves.
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and status = 'approved'
$$;

create or replace function public.is_board() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'board', false)
$$;

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() is not null
$$;

-- New sign-ups get a profile. Students with a berkeley.edu address are approved at once;
-- partners and mentors wait for the board. Nobody can sign themselves up as board.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r text := coalesce(new.raw_user_meta_data->>'role', 'student');
begin
  if r not in ('student','partner','mentor') then r := 'student'; end if;
  insert into public.profiles (id, email, full_name, role, org, status)
  values (
    new.id, new.email,
    left(coalesce(new.raw_user_meta_data->>'full_name', ''), 80),
    r,
    left(coalesce(new.raw_user_meta_data->>'org', ''), 80),
    case when r = 'student' and lower(new.email) like '%@berkeley.edu' then 'approved' else 'pending' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only the board can change someone's role or approval.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is empty in the SQL Editor, where the club admin sets the first board member.
  if auth.uid() is not null and not public.is_board() and (new.role <> old.role or new.status <> old.status or new.email <> old.email) then
    raise exception 'Only the HBAB board can change roles or approvals';
  end if;
  return new;
end $$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

alter table public.profiles enable row level security;
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select
  using (id = auth.uid() or public.is_board());
drop policy if exists "profiles update" on public.profiles;
create policy "profiles update" on public.profiles for update
  using (id = auth.uid() or public.is_board());
drop policy if exists "profiles delete" on public.profiles;
create policy "profiles delete" on public.profiles for delete
  using (public.is_board());

-- ---------- Postings ----------
create table if not exists public.postings (
  id           uuid primary key default gen_random_uuid(),
  created_by   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  company      text not null check (length(company) between 1 and 80),
  title        text not null check (length(title) between 1 and 120),
  kind         text not null check (kind in ('Internship','Job','Research')),
  schedule     text not null check (schedule in ('Part-time','Full-time')),
  location     text not null default '',
  mode         text not null default 'On-site' check (mode in ('On-site','Hybrid','Remote')),
  pay          text not null default '',
  deadline     date,
  description  text not null check (length(description) between 1 and 4000),
  requirements text not null default '',
  portal_url   text check (portal_url is null or portal_url ~ '^https://[^[:space:]]+$'),
  status       text not null default 'open' check (status in ('open','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.postings enable row level security;
drop policy if exists "postings read" on public.postings;
create policy "postings read" on public.postings for select
  using (public.is_approved());
drop policy if exists "postings insert" on public.postings;
create policy "postings insert" on public.postings for insert
  with check (created_by = auth.uid() and public.my_role() in ('partner','board'));
drop policy if exists "postings update" on public.postings;
create policy "postings update" on public.postings for update
  using ((created_by = auth.uid() and public.my_role() in ('partner','board')) or public.is_board())
  with check (created_by = auth.uid() or public.is_board());
drop policy if exists "postings delete" on public.postings;
create policy "postings delete" on public.postings for delete
  using ((created_by = auth.uid() and public.my_role() in ('partner','board')) or public.is_board());

-- ---------- Applications ----------
create table if not exists public.applications (
  id           uuid primary key default gen_random_uuid(),
  posting_id   uuid not null references public.postings(id) on delete cascade,
  student_id   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  full_name    text not null check (length(full_name) between 1 and 80),
  email        text not null check (length(email) between 3 and 120),
  year         text not null,
  major        text not null check (length(major) between 1 and 120),
  resume_url   text not null check (resume_url ~ '^https://[^[:space:]]+$'),
  linkedin_url text check (linkedin_url is null or linkedin_url ~ '^https://[^[:space:]]+$'),
  why          text not null check (length(why) between 1 and 1500),
  status       text not null default 'submitted' check (status in ('submitted','reviewing','interview','offer','not_selected')),
  created_at   timestamptz not null default now(),
  unique (posting_id, student_id)
);

create or replace function public.owns_posting(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.postings where id = p and created_by = auth.uid())
$$;

create or replace function public.posting_is_open(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.postings
                 where id = p and status = 'open' and (deadline is null or deadline >= (now() at time zone 'America/Los_Angeles')::date))
$$;

-- Companies and the board may change only the status of an application; students may not change it.
create or replace function public.guard_application() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.student_id <> old.student_id or new.posting_id <> old.posting_id then
    raise exception 'An application cannot be moved';
  end if;
  if old.student_id = auth.uid() and not public.is_board() and not public.owns_posting(old.posting_id) then
    if new.status <> old.status then raise exception 'Only the company or board sets the status'; end if;
  elsif (row(new.full_name,new.email,new.year,new.major,new.resume_url,new.linkedin_url,new.why)
         is distinct from row(old.full_name,old.email,old.year,old.major,old.resume_url,old.linkedin_url,old.why)) then
    raise exception 'Only the applicant can change their answers';
  end if;
  return new;
end $$;

drop trigger if exists guard_application on public.applications;
create trigger guard_application before update on public.applications
  for each row execute function public.guard_application();

alter table public.applications enable row level security;
drop policy if exists "applications read" on public.applications;
create policy "applications read" on public.applications for select
  using (student_id = auth.uid() or public.is_board() or public.owns_posting(posting_id));
drop policy if exists "applications insert" on public.applications;
create policy "applications insert" on public.applications for insert
  with check (student_id = auth.uid() and public.my_role() = 'student' and public.posting_is_open(posting_id));
drop policy if exists "applications update" on public.applications;
create policy "applications update" on public.applications for update
  using (student_id = auth.uid() or public.is_board() or public.owns_posting(posting_id));
drop policy if exists "applications delete" on public.applications;
create policy "applications delete" on public.applications for delete
  using (student_id = auth.uid() or public.is_board());

-- ---------- Mentors ----------
create table if not exists public.mentors (
  id           uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  name         text not null check (length(name) between 1 and 80),
  company      text not null check (length(company) between 1 and 80),
  title        text not null check (length(title) between 1 and 100),
  focus        text[] not null default '{}',
  bio          text not null default '' check (length(bio) <= 600),
  booking_url  text not null check (booking_url ~ '^https://[^[:space:]]+$'),
  availability text not null default '',
  active       boolean not null default true,
  updated_at   timestamptz not null default now()
);

alter table public.mentors enable row level security;
drop policy if exists "mentors read" on public.mentors;
create policy "mentors read" on public.mentors for select
  using (public.is_approved() and (active or id = auth.uid() or public.is_board()));
drop policy if exists "mentors insert" on public.mentors;
create policy "mentors insert" on public.mentors for insert
  with check (id = auth.uid() and public.my_role() in ('mentor','board'));
drop policy if exists "mentors update" on public.mentors;
create policy "mentors update" on public.mentors for update
  using ((id = auth.uid() and public.my_role() in ('mentor','board')) or public.is_board())
  with check (id = auth.uid() or public.is_board());
drop policy if exists "mentors delete" on public.mentors;
create policy "mentors delete" on public.mentors for delete
  using (id = auth.uid() or public.is_board());

-- Signed-out visitors get nothing; signed-in people go through the rules above.
revoke all on public.profiles, public.postings, public.applications, public.mentors from anon;
grant select, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.postings, public.applications, public.mentors to authenticated;
