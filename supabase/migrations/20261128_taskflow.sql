-- TaskFlow: личные аккаунты, облачное хранение и изоляция данных.
-- Выполните миграцию через Supabase CLI или SQL Editor от имени владельца проекта.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Пользователь',
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id text primary key, user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, description text not null default '', color text not null,
  favorite boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.kanban_columns (
  id text primary key, user_id uuid not null references auth.users(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  name text not null, order_index integer not null default 0
);
create table if not exists public.tasks (
  id text primary key, user_id uuid not null references auth.users(id) on delete cascade,
  project_id text not null references public.projects(id) on delete cascade,
  column_id text not null references public.kanban_columns(id) on delete cascade,
  title text not null, description text not null default '', priority text not null default 'medium', due_date timestamptz,
  tags jsonb not null default '[]'::jsonb, checklist jsonb not null default '[]'::jsonb,
  completed boolean not null default false, favorite boolean not null default false,
  created_at timestamptz not null default now(), order_index bigint not null default 0
);
create table if not exists public.wishlists (
  id text primary key, user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, description text not null default '', color text not null,
  favorite boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.wishes (
  id text primary key, user_id uuid not null references auth.users(id) on delete cascade,
  wishlist_id text not null references public.wishlists(id) on delete cascade,
  title text not null, description text not null default '', image text not null default '', url text not null default '',
  price numeric not null default 0, currency text not null default 'USD', priority text not null default 'medium',
  status text not null default 'wanted', favorite boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_ref text not null, primary key (user_id, entity_ref)
);
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{"theme":"dark","currency":"USD","dateFormat":"locale","compact":false}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.activity (
  id text primary key, user_id uuid not null references auth.users(id) on delete cascade,
  text text not null, created_at timestamptz not null default now()
);
create table if not exists public.migration_imports (
  user_id uuid not null references auth.users(id) on delete cascade,
  source_hash text not null, imported_at timestamptz not null default now(),
  primary key (user_id, source_hash)
);

create index if not exists projects_user_id_idx on public.projects(user_id);
create index if not exists kanban_columns_user_id_idx on public.kanban_columns(user_id);
create index if not exists tasks_user_id_idx on public.tasks(user_id);
create index if not exists wishlists_user_id_idx on public.wishlists(user_id);
create index if not exists wishes_user_id_idx on public.wishes(user_id);
create index if not exists activity_user_id_idx on public.activity(user_id);

-- Каждый пользователь получает собственный профиль сразу после регистрации.
create or replace function public.handle_new_taskflow_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1), 'Пользователь'))
  on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_taskflow on auth.users;
create trigger on_auth_user_created_taskflow after insert on auth.users
  for each row execute procedure public.handle_new_taskflow_user();

-- RLS: ни одной политике не разрешается обходить проверку auth.uid().
do $$
declare target text;
begin
  foreach target in array array['profiles','projects','kanban_columns','tasks','wishlists','wishes','favorites','user_settings','activity','migration_imports']
  loop
    execute format('alter table public.%I enable row level security', target);
    execute format('revoke all on table public.%I from anon, authenticated', target);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', target);
    execute format('drop policy if exists %I on public.%I', target || '_select_own', target);
    execute format('drop policy if exists %I on public.%I', target || '_insert_own', target);
    execute format('drop policy if exists %I on public.%I', target || '_update_own', target);
    execute format('drop policy if exists %I on public.%I', target || '_delete_own', target);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', target || '_select_own', target);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', target || '_insert_own', target);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', target || '_update_own', target);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', target || '_delete_own', target);
  end loop;
end $$;

-- Приватное хранилище аватаров: путь должен начинаться с UUID вошедшего пользователя.
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', false) on conflict (id) do update set public = false;
drop policy if exists "avatars_select_own" on storage.objects;
drop policy if exists "avatars_insert_own" on storage.objects;
drop policy if exists "avatars_update_own" on storage.objects;
drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_select_own" on storage.objects for select to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "avatars_insert_own" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "avatars_update_own" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text)) with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "avatars_delete_own" on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

-- Одна RPC-операция заменяет только рабочее пространство текущего пользователя.
-- security invoker сохраняет действие в контексте JWT, поэтому RLS остаётся активным.
create or replace function public.replace_taskflow_workspace(p_snapshot jsonb, p_import_hash text default null)
returns boolean language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Требуется авторизация'; end if;
  if p_import_hash is not null and exists (select 1 from public.migration_imports where user_id = v_user and source_hash = p_import_hash) then return false; end if;
  delete from public.projects where user_id = v_user;
  delete from public.wishlists where user_id = v_user;
  delete from public.favorites where user_id = v_user;
  delete from public.activity where user_id = v_user;
  insert into public.projects (id,user_id,name,description,color,favorite,created_at)
  select id,v_user,name,description,color,favorite,created_at from jsonb_to_recordset(coalesce(p_snapshot->'projects','[]'::jsonb)) as x(id text,name text,description text,color text,favorite boolean,created_at timestamptz);
  insert into public.kanban_columns (id,user_id,project_id,name,order_index)
  select id,v_user,project_id,name,order_index from jsonb_to_recordset(coalesce(p_snapshot->'columns','[]'::jsonb)) as x(id text,project_id text,name text,order_index integer);
  insert into public.tasks (id,user_id,project_id,column_id,title,description,priority,due_date,tags,checklist,completed,favorite,created_at,order_index)
  select id,v_user,project_id,column_id,title,description,priority,due_date,tags,checklist,completed,favorite,created_at,order_index from jsonb_to_recordset(coalesce(p_snapshot->'tasks','[]'::jsonb)) as x(id text,project_id text,column_id text,title text,description text,priority text,due_date timestamptz,tags jsonb,checklist jsonb,completed boolean,favorite boolean,created_at timestamptz,order_index bigint);
  insert into public.wishlists (id,user_id,name,description,color,favorite,created_at)
  select id,v_user,name,description,color,favorite,created_at from jsonb_to_recordset(coalesce(p_snapshot->'wishlists','[]'::jsonb)) as x(id text,name text,description text,color text,favorite boolean,created_at timestamptz);
  insert into public.wishes (id,user_id,wishlist_id,title,description,image,url,price,currency,priority,status,favorite,created_at)
  select id,v_user,wishlist_id,title,description,image,url,price,currency,priority,status,favorite,created_at from jsonb_to_recordset(coalesce(p_snapshot->'wishes','[]'::jsonb)) as x(id text,wishlist_id text,title text,description text,image text,url text,price numeric,currency text,priority text,status text,favorite boolean,created_at timestamptz);
  insert into public.favorites (user_id,entity_ref) select v_user,entity_ref from jsonb_to_recordset(coalesce(p_snapshot->'favorites','[]'::jsonb)) as x(entity_ref text);
  insert into public.activity (id,user_id,text,created_at) select id,v_user,text,created_at from jsonb_to_recordset(coalesce(p_snapshot->'activity','[]'::jsonb)) as x(id text,text text,created_at timestamptz);
  insert into public.user_settings (user_id,data,updated_at) values (v_user,coalesce(p_snapshot->'settings','{}'::jsonb),now()) on conflict (user_id) do update set data=excluded.data,updated_at=now();
  if p_import_hash is not null then insert into public.migration_imports (user_id,source_hash) values (v_user,p_import_hash) on conflict do nothing; end if;
  return true;
end;
$$;
revoke all on function public.replace_taskflow_workspace(jsonb,text) from public;
grant execute on function public.replace_taskflow_workspace(jsonb,text) to authenticated;
