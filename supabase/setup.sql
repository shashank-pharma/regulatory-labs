-- Regulatory Labs: video uploads by the admin and by faculty
-- For a new, empty Supabase project. Runs as one transaction: all of it works or none of it does.
-- The project "mra-films" of the author already has these rules. Do not run this file there: it would stop with "already exists" and change nothing.
--
-- Who can do what
--   Visitor (role anon)            : sees shown videos only
--   Signed in, not in "faculty"    : the same as a visitor
--   In "faculty" with role faculty : also adds videos, and sees, changes, shows, hides and deletes their own
--   In "faculty" with role admin   : adds videos, and sees, changes, shows, hides and deletes every video
--   Adding people, changing a role : only from the Supabase dashboard

begin;

-- 1. People who may upload --------------------------------------------------

create table public.faculty (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 100),
  -- The smaller role is the default, so nobody becomes admin by a forgotten field.
  role      text not null default 'faculty' check (role in ('faculty', 'admin')),
  added_at  timestamptz not null default now()
);

alter table public.faculty enable row level security;

-- Start from zero, then give only what is needed.
revoke all on table public.faculty from anon, authenticated;
grant select on table public.faculty to authenticated;

-- A signed-in person can read only their own row. There is no insert, update or
-- delete grant and no such policy, not even for the admin. So nobody can add
-- themselves or change a role from the app.
create policy "A person can see their own row"
  on public.faculty for select to authenticated
  using (user_id = (select auth.uid()));

-- 2. "Which role does this person have?" ------------------------------------
-- 'admin', 'faculty', or null for everyone else. It lives in a schema that the
-- Data API does not expose, and runs with the caller's own rights (security
-- invoker), so it bypasses nothing. It reads the table every time, so removing
-- a person or changing a role works at once.

create schema private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create function private.my_role()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select role from public.faculty where user_id = (select auth.uid());
$$;

revoke all on function private.my_role() from public, anon, authenticated;
grant execute on function private.my_role() to authenticated;

-- 3. Videos -----------------------------------------------------------------

create table public.videos (
  id         uuid primary key default gen_random_uuid(),
  subject_id text not null check (subject_id ~ '^[a-z0-9-]{2,40}$'),   -- 'mra101t'
  unit       smallint check (unit between 1 and 20),                    -- null: an extra video, not in a unit
  title      text not null check (char_length(btrim(title)) between 1 and 120),
  note       text not null default '' check (char_length(note) <= 500),
  -- Only the 11-character YouTube id is stored, never a free link.
  youtube_id text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  -- <id of the person who uploaded>/<random id>.mp4 or .webm
  file_path  text unique check (file_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$'),
  is_shown   boolean not null default false,
  -- The owner. The database fills it in; the app can neither send nor change it.
  -- If the account is deleted, the video stays and only the admin can manage it.
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint videos_one_source check (num_nonnulls(youtube_id, file_path) = 1)
);

create index videos_subject_unit_idx on public.videos (subject_id, unit, created_at);
create index videos_created_by_idx on public.videos (created_by);

alter table public.videos enable row level security;

revoke all on table public.videos from anon, authenticated;

grant select (id, subject_id, unit, title, note, youtube_id, file_path, is_shown, created_at)
  on table public.videos to anon, authenticated;
-- Signed-in people can also read the owner's id: the Faculty page needs it to
-- know which videos are their own.
grant select (created_by) on table public.videos to authenticated;
-- "is_shown" and "created_by" are missing here on purpose: a new video can only
-- start hidden, and always belongs to the person who added it.
grant insert (subject_id, unit, title, note, youtube_id, file_path)
  on table public.videos to authenticated;
-- The video itself and its owner cannot be changed; delete it and add a new one.
grant update (subject_id, unit, title, note, is_shown)
  on table public.videos to authenticated;
grant delete on table public.videos to authenticated;

create policy "Everyone sees shown videos"
  on public.videos for select to anon, authenticated
  using (is_shown);

create policy "Admin sees every video, faculty their own"
  on public.videos for select to authenticated
  using (
    (select private.my_role()) = 'admin'
    or ((select private.my_role()) = 'faculty' and created_by = (select auth.uid()))
  );

-- A file must lie in the person's own folder, so nobody can claim another person's file.
create policy "Admin and faculty add their own videos"
  on public.videos for insert to authenticated
  with check (
    (select private.my_role()) in ('admin', 'faculty')
    and created_by = (select auth.uid())
    and (file_path is null or split_part(file_path, '/', 1) = (select auth.uid())::text)
  );

create policy "Admin changes every video, faculty their own"
  on public.videos for update to authenticated
  using (
    (select private.my_role()) = 'admin'
    or ((select private.my_role()) = 'faculty' and created_by = (select auth.uid()))
  )
  with check (
    (select private.my_role()) = 'admin'
    or ((select private.my_role()) = 'faculty' and created_by = (select auth.uid()))
  );

create policy "Admin deletes every video, faculty their own"
  on public.videos for delete to authenticated
  using (
    (select private.my_role()) = 'admin'
    or ((select private.my_role()) = 'faculty' and created_by = (select auth.uid()))
  );

-- 4. Storage for MP4 and WebM files -----------------------------------------
-- The bucket is private. In a public bucket, anyone with the address could open
-- a hidden video. 50 MB is the most a Free project allows for one file.
-- Supabase has Row Level Security already on for storage.objects.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 52428800, array['video/mp4', 'video/webm']);

create policy "Everyone opens files of shown videos"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'videos'
    and exists (
      select 1 from public.videos v
      where v.file_path = storage.objects.name and v.is_shown
    )
  );

create policy "Admin opens every video file, faculty their own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'videos'
    and (
      (select private.my_role()) = 'admin'
      or ((select private.my_role()) = 'faculty' and split_part(name, '/', 1) = (select auth.uid())::text)
    )
  );

create policy "Admin and faculty upload into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'videos'
    and (select private.my_role()) in ('admin', 'faculty')
    and split_part(name, '/', 1) = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$'
  );

create policy "Admin deletes every video file, faculty their own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'videos'
    and (
      (select private.my_role()) = 'admin'
      or ((select private.my_role()) = 'faculty' and split_part(name, '/', 1) = (select auth.uid())::text)
    )
  );

-- No update policy: a file can never be overwritten or moved.

commit;
