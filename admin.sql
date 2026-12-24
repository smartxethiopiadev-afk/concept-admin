-- Supabase > SQL Editor. ኢሜይሉን በራስህ ቀይረው።
create table if not exists public.app_admins(email text primary key);
alter table public.app_admins enable row level security;
insert into public.app_admins values ('you@example.com') on conflict do nothing;

create or replace function public.is_app_admin() returns boolean
language sql security definer set search_path = public as
$$ select exists(select 1 from app_admins where lower(email)=lower(auth.jwt()->>'email')) $$;

do $$ declare t text; begin
  foreach t in array array['questions','learning_contents','videos','payment_submissions','feedback_reports','student_progress'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (is_app_admin()) with check (is_app_admin())', t);
  end loop;
end $$;

drop policy if exists admin_upload on storage.objects;
create policy admin_upload on storage.objects for insert to authenticated
with check (bucket_id = 'videos' and public.is_app_admin());
