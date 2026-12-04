-- ==========================================
-- GLOBAL NEWS - DATABASE & SECURITY
-- ==========================================

-- 1. ADMIN TABLE
create table if not exists public.admins (
    user_id uuid primary key references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);

-- 2. ARTICLES TABLE
create table if not exists public.articles (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    category text not null default 'GENERAL',
    description text not null,
    image_url text,
    published boolean not null default false,
    created_at timestamptz not null default now()
);

-- 3. VIDEOS TABLE
create table if not exists public.videos (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    description text,
    storage_path text not null,
    published boolean not null default false,
    created_at timestamptz not null default now()
);

-- 4. ENABLE ROW LEVEL SECURITY
alter table public.admins enable row level security;
alter table public.articles enable row level security;
alter table public.videos enable row level security;

-- 5. ADMIN CHECK FUNCTION
create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.admins
        where user_id = (select auth.uid())
    );
$$;

revoke execute on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

-- 6. TABLE PERMISSIONS
revoke all on public.admins from anon, authenticated;
revoke all on public.articles from anon, authenticated;
revoke all on public.videos from anon, authenticated;

grant select on public.admins to authenticated;

grant select on public.articles to anon, authenticated;
grant insert, update, delete on public.articles to authenticated;

grant select on public.videos to anon, authenticated;
grant insert, update, delete on public.videos to authenticated;

-- 7. ADMIN POLICIES
drop policy if exists "Admin can view own record" on public.admins;

create policy "Admin can view own record"
on public.admins
for select
to authenticated
using (user_id = (select auth.uid()));

-- 8. ARTICLE POLICIES
drop policy if exists "Public can read published articles" on public.articles;
drop policy if exists "Admins can manage articles" on public.articles;

create policy "Public can read published articles"
on public.articles
for select
to anon, authenticated
using (
    published = true
    or (select private.is_admin())
);

create policy "Admins can manage articles"
on public.articles
for all
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

-- 9. VIDEO POLICIES
drop policy if exists "Public can read published videos" on public.videos;
drop policy if exists "Admins can manage videos" on public.videos;

create policy "Public can read published videos"
on public.videos
for select
to anon, authenticated
using (
    published = true
    or (select private.is_admin())
);

create policy "Admins can manage videos"
on public.videos
for all
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

-- 10. CREATE PUBLIC VIDEO BUCKET
insert into storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
values (
    'news-videos',
    'news-videos',
    true,
    104857600,
    array['video/mp4', 'video/webm']
)
on conflict (id)
do update set
    public = true,
    file_size_limit = 104857600,
    allowed_mime_types = array['video/mp4', 'video/webm'];

-- 11. STORAGE SECURITY
drop policy if exists "Admins can upload news videos" on storage.objects;
drop policy if exists "Admins can update news videos" on storage.objects;
drop policy if exists "Admins can delete news videos" on storage.objects;

create policy "Admins can upload news videos"
on storage.objects
for insert
to authenticated
with check (
    bucket_id = 'news-videos'
    and (select private.is_admin())
);

create policy "Admins can update news videos"
on storage.objects
for update
to authenticated
using (
    bucket_id = 'news-videos'
    and (select private.is_admin())
)
with check (
    bucket_id = 'news-videos'
    and (select private.is_admin())
);

create policy "Admins can delete news videos"
on storage.objects
for delete
to authenticated
using (
    bucket_id = 'news-videos'
    and (select private.is_admin())
);

-- ==========================================
-- GLOBAL NEWS DATABASE SETUP COMPLETE
-- ==========================================
