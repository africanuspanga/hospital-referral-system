-- ============================================================
-- Rufaa: referral system for Eye, Hope IVF and ICM.
-- Lives in its own "referrals" schema inside the Eye Clinic Supabase project
-- and touches nothing in "public".
--
-- Access model: only the app's server (service_role) can reach this schema.
-- anon and authenticated get no grants and RLS is on with no policies, so a
-- doctor's login token cannot read patient data directly through the API.
-- ============================================================

create schema if not exists referrals;
revoke all on schema referrals from public, anon, authenticated;
grant usage on schema referrals to service_role;

create table if not exists referrals.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'doctor' check (role in ('doctor', 'staff')),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null unique check (email = lower(email)),
  phone text not null unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  source_type text not null default 'doctor' check (source_type in ('doctor', 'hospital', 'clinic', 'other')),
  workplace text not null default '' check (char_length(workplace) <= 200),
  specialty text not null default '' check (char_length(specialty) <= 120),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists referrals.services (
  id uuid primary key default gen_random_uuid(),
  clinic text not null check (clinic in ('eye', 'hope', 'icm')),
  department text not null,
  category text not null default '',
  name text not null check (char_length(name) between 2 and 200),
  detail text not null default '',
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (clinic, department, category, name)
);

-- Doctor and service details are copied onto each referral so an old slip
-- never changes when a profile or a service is edited later.
create table if not exists referrals.referrals (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 10001) unique,
  slip_token text not null unique check (char_length(slip_token) >= 32),
  doctor_id uuid references referrals.profiles (id) on delete set null,
  doctor_name text not null,
  doctor_phone text not null,
  doctor_source_type text not null,
  doctor_workplace text not null default '',
  doctor_specialty text not null default '',
  service_id uuid references referrals.services (id) on delete set null,
  service_name text not null,
  service_department text not null,
  clinic text not null check (clinic in ('eye', 'hope', 'icm')),
  patient_name text not null check (char_length(patient_name) between 2 and 120),
  patient_phone text not null check (patient_phone ~ '^\+[1-9][0-9]{7,14}$'),
  patient_gender text not null check (patient_gender in ('male', 'female')),
  patient_address text not null default '' check (char_length(patient_address) <= 200),
  concern text not null check (char_length(concern) between 2 and 2000),
  referral_date date not null,
  status text not null default 'new'
    check (status in ('new', 'contacted', 'arrived', 'completed', 'no_show')),
  staff_notes text not null default '' check (char_length(staff_notes) <= 4000),
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search text generated always as (
    lower(number::text || ' ' || patient_name || ' ' || patient_phone || ' ' || doctor_name || ' ' || service_name)
  ) stored
);
create index if not exists referrals_created_idx on referrals.referrals (created_at desc);
create index if not exists referrals_doctor_idx on referrals.referrals (doctor_id, created_at desc);
create index if not exists referrals_status_idx on referrals.referrals (status, created_at desc);

create table if not exists referrals.status_events (
  id bigint generated always as identity primary key,
  referral_id uuid not null references referrals.referrals (id) on delete cascade,
  status text not null,
  created_at timestamptz not null default now()
);
create index if not exists status_events_referral_idx on referrals.status_events (referral_id, created_at);

create table if not exists referrals.settings (
  id boolean primary key default true check (id),
  invite_code text not null default replace(gen_random_uuid()::text, '-', ''),
  alert_emails text[] not null default '{}',
  whatsapp_number text not null default '+255725829595',
  updated_at timestamptz not null default now()
);
insert into referrals.settings (id) values (true) on conflict (id) do nothing;

create or replace view referrals.doctor_stats with (security_invoker = true) as
  select p.id, p.full_name, p.email, p.phone, p.source_type, p.workplace, p.specialty, p.is_active, p.created_at,
         count(r.id)::int as referral_count,
         (count(r.id) filter (where r.status in ('arrived', 'completed')))::int as arrived_count,
         max(r.created_at) as last_referral_at
  from referrals.profiles p
  left join referrals.referrals r on r.doctor_id = p.id
  where p.role = 'doctor'
  group by p.id;

create or replace function referrals.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Every status a referral has had, written by the database so none is missed.
create or replace function referrals.log_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into referrals.status_events (referral_id, status) values (new.id, new.status);
  end if;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'referrals', 'settings'] loop
    execute format('drop trigger if exists touch on referrals.%I', t);
    execute format('create trigger touch before update on referrals.%I for each row execute function referrals.touch()', t);
  end loop;
  foreach t in array array['profiles', 'services', 'referrals', 'status_events', 'settings'] loop
    execute format('alter table referrals.%I enable row level security', t);
  end loop;
end $$;
drop trigger if exists log_status on referrals.referrals;
create trigger log_status after insert or update of status on referrals.referrals
  for each row execute function referrals.log_status();

revoke all on all tables in schema referrals from public, anon, authenticated;
revoke all on all functions in schema referrals from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema referrals to service_role;
grant usage on all sequences in schema referrals to service_role;
grant execute on all functions in schema referrals to service_role;
