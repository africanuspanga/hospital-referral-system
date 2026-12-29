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
-- Services copied from the three clinic websites on 2026-12-29.
-- Safe to run again: existing rows are left alone.
insert into referrals.services (clinic, department, category, name, detail, sort_order) values
  ('eye', 'Eye care', 'Surgery', 'Cataract Surgery', '', 1),
  ('eye', 'Eye care', 'Surgery', 'Multifocal Cataract Surgery', '', 2),
  ('eye', 'Eye care', 'Medical', 'Glaucoma', '', 3),
  ('eye', 'Eye care', 'Specialist', 'Retina – Diabetic Retinopathy', '', 4),
  ('eye', 'Eye care', 'Specialist', 'Keratoconus Crosslinking', '', 5),
  ('eye', 'Eye care', 'Surgery', 'Cornea Transplant', '', 6),
  ('eye', 'Eye care', 'General', 'Optic Department', '', 7),
  ('eye', 'Eye care', 'General', 'General Eye Examination', '', 8),
  ('eye', 'Eye care', 'Diagnostics', 'Eye Tests (Diagnostics)', '', 9),
  ('eye', 'Eye care', 'Diagnostics', 'Optical Coherence Tomography (OCT)', '', 10),
  ('eye', 'Eye care', 'Diagnostics', 'Fundus Fluorescein Angiography (FFA)', '', 11),
  ('eye', 'Eye care', 'Diagnostics', 'Corneal Topography', '', 12),
  ('eye', 'Eye care', 'Diagnostics', 'Keratometry', '', 13),
  ('eye', 'Eye care', 'Diagnostics', 'Pachymetry', '', 14),
  ('eye', 'Eye care', 'Diagnostics', 'Tonometry', '', 15),
  ('eye', 'Eye care', 'Diagnostics', 'Visual Field Test', '', 16),
  ('eye', 'Eye care', 'Diagnostics', 'A-Scan Ultrasound Biometry', '', 17),
  ('eye', 'Eye care', 'Diagnostics', 'Automated Refractor', '', 18),
  ('eye', 'Eye care', 'Diagnostics', 'Lens Meter', '', 19),
  ('eye', 'Eye care', 'Diagnostics', 'Argon Laser Trabeculoplasty (ALT)', '', 20),
  ('eye', 'Eye care', 'Diagnostics', 'YAG Laser', '', 21),
  ('hope', 'Fertility & IVF', 'Fertility & IVF Services', 'Fertility Check-Up & Assessment', '', 22),
  ('hope', 'Fertility & IVF', 'Fertility & IVF Services', 'IVF Treatment Guidance', '', 23),
  ('hope', 'Fertility & IVF', 'Fertility & IVF Services', 'IUI / Intrauterine Insemination', '', 24),
  ('hope', 'Fertility & IVF', 'Male Fertility Services', 'Male Fertility Assessment', '', 25),
  ('hope', 'Fertility & IVF', 'Women’s Health & Gynecology', 'PCOS Care', '', 26),
  ('hope', 'Fertility & IVF', 'Women’s Health & Gynecology', 'Fibroids Care', '', 27),
  ('hope', 'Fertility & IVF', 'Women’s Health & Gynecology', 'Endometriosis Care', '', 28),
  ('hope', 'Fertility & IVF', 'Fertility Preservation', 'Egg Freezing', '', 29),
  ('hope', 'Fertility & IVF', 'Fertility Preservation', 'Sperm Freezing', '', 30),
  ('hope', 'Fertility & IVF', 'Reproductive Surgery', 'Hysteroscopy', '', 31),
  ('hope', 'Fertility & IVF', 'Reproductive Surgery', 'Laparoscopy', '', 32),
  ('hope', 'Fertility & IVF', 'Male Fertility Services', 'TESA (Testicular Sperm Aspiration)', '', 33),
  ('hope', 'Fertility & IVF', 'Male Fertility Services', 'Micro-TESE (Microsurgical Testicular Sperm Extraction)', '', 34),
  ('hope', 'Fertility & IVF', 'Male Fertility Services', 'DNA Fragmentation Test', '', 35),
  ('icm', 'Gynecology', 'General', 'Gynecology consultation', 'The clinic decides what is needed', 36),
  ('icm', 'Gynecology', 'Pregnancy & Delivery Care', 'Antenatal pregnancy care', '', 37),
  ('icm', 'Gynecology', 'Pregnancy & Delivery Care', 'Treatment of recurrent pregnancy loss', '', 38),
  ('icm', 'Gynecology', 'Pregnancy & Delivery Care', 'Follow-up and antenatal care for high-risk pregnancies', '', 39),
  ('icm', 'Gynecology', 'Pregnancy & Delivery Care', 'Management of medical disorders during pregnancy, including diabetes and hypertension in pregnancy', '', 40),
  ('icm', 'Gynecology', 'Pregnancy & Delivery Care', 'Normal vaginal delivery, including painless delivery options', '', 41),
  ('icm', 'Gynecology', 'Pregnancy & Delivery Care', 'Cesarean section, including painless delivery options (PCA and TAP block)', '', 42),
  ('icm', 'Gynecology', 'Pregnancy & Delivery Care', 'Medical and surgical treatment of ectopic pregnancy', '', 43),
  ('icm', 'Gynecology', 'Gynecology Services', 'Infertility assessment and treatment', '', 44),
  ('icm', 'Gynecology', 'Gynecology Services', 'Ovarian cyst management', 'aspiration, medical treatment, surgery and laparoscopy', 45),
  ('icm', 'Gynecology', 'Gynecology Services', 'Fibroid management', 'medical and surgical treatment', 46),
  ('icm', 'Gynecology', 'Gynecology Services', 'Diagnosis and treatment of sexually transmitted diseases', '', 47),
  ('icm', 'Gynecology', 'Gynecology Services', 'Management of irregular, painful menses', '', 48),
  ('icm', 'Gynecology', 'Gynecology Services', 'PCOS management', 'medical and laparoscopic treatment', 49),
  ('icm', 'Gynecology', 'Gynecology Services', 'Treatment of endometriosis and chronic pelvic pain', '', 50),
  ('icm', 'Gynecology', 'Gynecology Services', 'Management of urinary incontinence and pelvic organ prolapse', '', 51),
  ('icm', 'Gynecology', 'Gynecology Services', 'Cervical cancer screening', '', 52),
  ('icm', 'Gynecology', 'Gynecology Services', 'Family-planning counselling and treatment options', '', 53),
  ('icm', 'Gynecology', 'Gynecology Services', 'Pre-conception (pre-marital) check-up for couples', '', 54),
  ('icm', 'Dermatology & Aesthetics', 'General', 'Dermatology & Aesthetics consultation', 'The clinic decides what is needed', 55),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of acne', '', 56),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of acne scars', '', 57),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of keloid scars', '', 58),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of hyperpigmentation and melasma', '', 59),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of skin tags', '', 60),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Wart removal', '', 61),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of age spots and freckles', '', 62),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of skin blemishes', '', 63),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of psoriasis and vitiligo', '', 64),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of hair loss and alopecia', '', 65),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of hirsutism', '', 66),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of fungal and viral skin diseases', '', 67),
  ('icm', 'Dermatology & Aesthetics', 'Medical Dermatology', 'Treatment of hyperhidrosis (excessive sweating)', '', 68),
  ('icm', 'Dermatology & Aesthetics', 'Botox', 'Forehead lines', '', 69),
  ('icm', 'Dermatology & Aesthetics', 'Botox', 'Crow’s feet', '', 70),
  ('icm', 'Dermatology & Aesthetics', 'Botox', 'Bunny lines', '', 71),
  ('icm', 'Dermatology & Aesthetics', 'Botox', 'Masseter treatment', '', 72),
  ('icm', 'Dermatology & Aesthetics', 'Botox', 'Hyperhidrosis (excessive sweating)', '', 73),
  ('icm', 'Dermatology & Aesthetics', 'Botox', 'Migraine and bruxism', '', 74),
  ('icm', 'Dermatology & Aesthetics', 'Botox', 'Neck rejuvenation', '', 75),
  ('icm', 'Dermatology & Aesthetics', 'Dermal Fillers', 'Lip filler', '', 76),
  ('icm', 'Dermatology & Aesthetics', 'Dermal Fillers', 'Nasolabial line correction', '', 77),
  ('icm', 'Dermatology & Aesthetics', 'Dermal Fillers', 'Nose filler', '', 78),
  ('icm', 'Dermatology & Aesthetics', 'Dermal Fillers', 'Tear-trough treatment', '', 79),
  ('icm', 'Dermatology & Aesthetics', 'Dermal Fillers', 'Chin filler', '', 80),
  ('icm', 'Dermatology & Aesthetics', 'Dermal Fillers', 'Jawline filler', '', 81),
  ('icm', 'Dermatology & Aesthetics', 'Dermal Fillers', 'Cheek contouring', '', 82),
  ('icm', 'Dermatology & Aesthetics', 'Thread Lifting', 'Thread lifting of the face', '', 83),
  ('icm', 'Dermatology & Aesthetics', 'Mesotherapy & Skin Rejuvenation', 'Microneedling', '', 84),
  ('icm', 'Dermatology & Aesthetics', 'Mesotherapy & Skin Rejuvenation', 'PRP (platelet-rich plasma) regenerative therapy', '', 85),
  ('icm', 'Dermatology & Aesthetics', 'Mesotherapy & Skin Rejuvenation', 'Meso Glow microneedling', '', 86),
  ('icm', 'Dermatology & Aesthetics', 'Mesotherapy & Skin Rejuvenation', 'Exosome therapy', '', 87),
  ('icm', 'Dermatology & Aesthetics', 'Laser Therapy', 'Laser hair removal', '', 88),
  ('icm', 'Dermatology & Aesthetics', 'Laser Therapy', 'Fractional laser', '', 89),
  ('icm', 'Dermatology & Aesthetics', 'Body Treatments', 'Hydrofacial treatment', '', 90),
  ('icm', 'Dermatology & Aesthetics', 'Body Treatments', 'Microneedling with radiofrequency (RF)', '', 91),
  ('icm', 'Dermatology & Aesthetics', 'Body Treatments', 'Body lifting', '', 92),
  ('icm', 'Dermatology & Aesthetics', 'Body Treatments', 'Body contouring', '', 93),
  ('icm', 'Dermatology & Aesthetics', 'Body Treatments', 'Cryolipolysis and slimming', '', 94),
  ('icm', 'Dental', 'General', 'Dental consultation', 'The clinic decides what is needed', 95),
  ('icm', 'Dental', 'Preventive & General Dentistry', 'Full dental examinations', '', 96),
  ('icm', 'Dental', 'Preventive & General Dentistry', 'Professional scaling and polishing', '', 97),
  ('icm', 'Dental', 'Preventive & General Dentistry', 'Tooth-coloured fillings', '', 98),
  ('icm', 'Dental', 'Preventive & General Dentistry', 'Gum care', '', 99),
  ('icm', 'Dental', 'Preventive & General Dentistry', 'Oral-hygiene advice', '', 100),
  ('icm', 'Dental', 'Dental Implants & Restorative Dentistry', 'Dental implants', '', 101),
  ('icm', 'Dental', 'Dental Implants & Restorative Dentistry', 'Crowns', '', 102),
  ('icm', 'Dental', 'Dental Implants & Restorative Dentistry', 'Bridges', '', 103),
  ('icm', 'Dental', 'Dental Implants & Restorative Dentistry', 'Customised restorations', '', 104),
  ('icm', 'Dental', 'Orthodontics & Clear Aligners', 'Conventional braces', '', 105),
  ('icm', 'Dental', 'Orthodontics & Clear Aligners', 'Clear aligners', '', 106),
  ('icm', 'Dental', 'Cosmetic Dentistry', 'Professional teeth whitening', '', 107),
  ('icm', 'Dental', 'Cosmetic Dentistry', 'Porcelain veneers', '', 108),
  ('icm', 'Dental', 'Cosmetic Dentistry', 'Aesthetic restorations', '', 109),
  ('icm', 'Dental', 'Cosmetic Dentistry', 'Smile makeovers', '', 110),
  ('icm', 'Dental', 'Root Canal Treatment', 'Root canal therapy', '', 111),
  ('icm', 'Dental', 'Pediatric Dentistry', 'Preventive examinations', '', 112),
  ('icm', 'Dental', 'Pediatric Dentistry', 'Fillings', '', 113),
  ('icm', 'Dental', 'Pediatric Dentistry', 'Oral-health education', '', 114),
  ('icm', 'Orthopedics', 'General', 'Orthopedics consultation', 'The clinic decides what is needed', 115),
  ('icm', 'Orthopedics', 'Sports Medicine & Arthroscopy', 'Evaluation and management of ligament injuries', '', 116),
  ('icm', 'Orthopedics', 'Sports Medicine & Arthroscopy', 'Assessment and treatment of tendon injuries', '', 117),
  ('icm', 'Orthopedics', 'Sports Medicine & Arthroscopy', 'Management of meniscal injuries', '', 118),
  ('icm', 'Orthopedics', 'Sports Medicine & Arthroscopy', 'Treatment of articular cartilage injuries', '', 119),
  ('icm', 'Orthopedics', 'Sports Medicine & Arthroscopy', 'Minimally invasive arthroscopic procedures for the shoulder, knee, ankle and elbow', '', 120),
  ('icm', 'Orthopedics', 'Sports Medicine & Arthroscopy', 'Rehabilitation planning and guidance for a safe return to sport and active living', '', 121),
  ('icm', 'Orthopedics', 'Arthroplasty (Joint Replacement)', 'Assessment of patients with advanced osteoarthritis', '', 122),
  ('icm', 'Orthopedics', 'Arthroplasty (Joint Replacement)', 'Evaluation and management of avascular necrosis', '', 123),
  ('icm', 'Orthopedics', 'Arthroplasty (Joint Replacement)', 'Assessment of degenerative joint conditions', '', 124),
  ('icm', 'Orthopedics', 'Arthroplasty (Joint Replacement)', 'Hip replacement surgery', '', 125),
  ('icm', 'Orthopedics', 'Arthroplasty (Joint Replacement)', 'Knee replacement surgery and replacement of other affected joints', '', 126),
  ('icm', 'Orthopedics', 'Arthroplasty (Joint Replacement)', 'Pain relief and restoration of functional mobility', '', 127),
  ('icm', 'Orthopedics', 'Orthopedic Trauma', 'Acute management of fractures', '', 128),
  ('icm', 'Orthopedics', 'Orthopedic Trauma', 'Management of joint dislocations', '', 129),
  ('icm', 'Orthopedics', 'Orthopedic Trauma', 'Treatment of complex musculoskeletal injuries', '', 130),
  ('icm', 'Orthopedics', 'Orthopedic Trauma', 'Reconstructive management of nonunions and malunions', '', 131),
  ('icm', 'Orthopedics', 'Orthopedic Trauma', 'Correction of post-traumatic deformities', '', 132),
  ('icm', 'Orthopedics', 'Pediatric Orthopedic Surgery', 'Management of pediatric musculoskeletal conditions', '', 133),
  ('icm', 'Orthopedics', 'Pediatric Orthopedic Surgery', 'Treatment of traumatic injuries in children', '', 134),
  ('icm', 'Orthopedics', 'Pediatric Orthopedic Surgery', 'Assessment and management of growth-plate injuries', '', 135),
  ('icm', 'Orthopedics', 'Pediatric Orthopedic Surgery', 'Care for congenital limb conditions', '', 136),
  ('icm', 'Orthopedics', 'Pediatric Orthopedic Surgery', 'Management of developmental limb problems', '', 137),
  ('icm', 'Orthopedics', 'Pediatric Orthopedic Surgery', 'Surgery planned around a growing child’s bones', '', 138),
  ('icm', 'Orthopedics', 'Hand Surgery & Microsurgery', 'Management of hand, wrist and forearm injuries', '', 139),
  ('icm', 'Orthopedics', 'Hand Surgery & Microsurgery', 'Tendon repair and reconstruction', '', 140),
  ('icm', 'Orthopedics', 'Hand Surgery & Microsurgery', 'Peripheral nerve repair and reconstruction', '', 141),
  ('icm', 'Orthopedics', 'Hand Surgery & Microsurgery', 'Vascular repair and reconstruction', '', 142),
  ('icm', 'Orthopedics', 'Hand Surgery & Microsurgery', 'Fracture fixation and ligament repair of the hand and wrist', '', 143),
  ('icm', 'Orthopedics', 'Hand Surgery & Microsurgery', 'Diagnosis and treatment of compression neuropathies', '', 144),
  ('icm', 'Orthopedics', 'Hand Surgery & Microsurgery', 'Microsurgical reconstruction using high-magnification techniques', '', 145),
  ('icm', 'Laboratory', 'General', 'Laboratory tests (listed in notes)', 'The clinic decides what is needed', 146),
  ('icm', 'Laboratory', 'Routine Haematology', 'Full blood count (FBC)', '', 147),
  ('icm', 'Laboratory', 'Routine Haematology', 'Hemoglobin (Hb)', '', 148),
  ('icm', 'Laboratory', 'Routine Haematology', 'Erythrocyte sedimentation rate (ESR)', '', 149),
  ('icm', 'Laboratory', 'Coagulation Profile', 'Prothrombin time (PT)', '', 150),
  ('icm', 'Laboratory', 'Coagulation Profile', 'International normalized ratio (INR)', '', 151),
  ('icm', 'Laboratory', 'Coagulation Profile', 'Partial thromboplastin time (PTT)', '', 152),
  ('icm', 'Laboratory', 'Coagulation Profile', 'D-dimer', '', 153),
  ('icm', 'Laboratory', 'Coagulation Profile', 'Fibrinogen', '', 154),
  ('icm', 'Laboratory', 'Special Haematology Tests', 'Sickling test', '', 155),
  ('icm', 'Laboratory', 'Special Haematology Tests', 'Reticulocyte count', '', 156),
  ('icm', 'Laboratory', 'Special Haematology Tests', 'CD4 test', '', 157),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'HIV', '', 158),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'VDRL (syphilis)', '', 159),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'Hepatitis B', '', 160),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'Hepatitis C', '', 161),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'HPV tests', '', 162),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'Pap smear', '', 163),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'Chlamydia', '', 164),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'Gonorrhea', '', 165),
  ('icm', 'Laboratory', 'Sexually Transmitted Diseases Screening', 'Herpes simplex virus', '', 166),
  ('icm', 'Laboratory', 'Serology', 'Hepatitis B screening', '', 167),
  ('icm', 'Laboratory', 'Serology', 'Blood grouping (ABO/Rh)', '', 168),
  ('icm', 'Laboratory', 'Serology', 'Hepatitis C screening', '', 169),
  ('icm', 'Laboratory', 'Serology', 'HIV test', '', 170),
  ('icm', 'Laboratory', 'Serology', 'Helicobacter pylori (H. pylori), serum', '', 171),
  ('icm', 'Laboratory', 'Serology', 'H. pylori, stool', '', 172),
  ('icm', 'Laboratory', 'Serology', 'Typhoid test / Widal test', '', 173),
  ('icm', 'Laboratory', 'Serology', 'Urine pregnancy test (UPT)', '', 174),
  ('icm', 'Laboratory', 'Serology', 'Dengue test', '', 175),
  ('icm', 'Laboratory', 'Serology', 'Malaria rapid diagnostic test (MRDT)', '', 176),
  ('icm', 'Laboratory', 'Serology', 'Venereal disease research laboratory test (VDRL)', '', 177),
  ('icm', 'Laboratory', 'Inflammatory Marker', 'C-reactive protein (CRP)', '', 178),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Alanine aminotransferase (ALT)', '', 179),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Aspartate aminotransferase (AST)', '', 180),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Albumin', '', 181),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Alkaline phosphatase (ALP)', '', 182),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Gamma-glutamyl transferase (GGT)', '', 183),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Total and direct bilirubin', '', 184),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Globulin', '', 185),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Albumin-to-globulin (A/G) ratio', '', 186),
  ('icm', 'Laboratory', 'Hepatic Profile', 'Total protein', '', 187),
  ('icm', 'Laboratory', 'Kidney Function Profile', 'Urea', '', 188),
  ('icm', 'Laboratory', 'Kidney Function Profile', 'Creatinine', '', 189),
  ('icm', 'Laboratory', 'Kidney Function Profile', 'Uric acid', '', 190),
  ('icm', 'Laboratory', 'Electrolytes & Minerals', 'Chloride', '', 191),
  ('icm', 'Laboratory', 'Electrolytes & Minerals', 'Sodium', '', 192),
  ('icm', 'Laboratory', 'Electrolytes & Minerals', 'Potassium', '', 193),
  ('icm', 'Laboratory', 'Electrolytes & Minerals', 'Magnesium', '', 194),
  ('icm', 'Laboratory', 'Electrolytes & Minerals', 'Calcium', '', 195),
  ('icm', 'Laboratory', 'Electrolytes & Minerals', 'Phosphorus', '', 196),
  ('icm', 'Laboratory', 'Thyroid Function Tests', 'Thyroid-stimulating hormone (TSH)', '', 197),
  ('icm', 'Laboratory', 'Thyroid Function Tests', 'Thyroxine (T4)', '', 198),
  ('icm', 'Laboratory', 'Thyroid Function Tests', 'Triiodothyronine (T3)', '', 199),
  ('icm', 'Laboratory', 'Thyroid Function Tests', 'Free T4 (FT4)', '', 200),
  ('icm', 'Laboratory', 'Thyroid Function Tests', 'Free T3 (FT3)', '', 201),
  ('icm', 'Laboratory', 'Thyroid Function Tests', 'Thyroglobulin', '', 202),
  ('icm', 'Laboratory', 'Lipid Profile', 'Total cholesterol', '', 203),
  ('icm', 'Laboratory', 'Lipid Profile', 'Triglycerides', '', 204),
  ('icm', 'Laboratory', 'Lipid Profile', 'HDL (high-density lipoprotein)', '', 205),
  ('icm', 'Laboratory', 'Lipid Profile', 'LDL (low-density lipoprotein)', '', 206),
  ('icm', 'Laboratory', 'Iron Studies', 'Iron', '', 207),
  ('icm', 'Laboratory', 'Iron Studies', 'Transferrin', '', 208),
  ('icm', 'Laboratory', 'Iron Studies', 'Ferritin', '', 209),
  ('icm', 'Laboratory', 'Iron Studies', 'Total iron-binding capacity (TIBC)', '', 210),
  ('icm', 'Laboratory', 'Body Fluid Analysis', 'Cerebrospinal fluid (CSF) glucose', '', 211),
  ('icm', 'Laboratory', 'Body Fluid Analysis', 'CSF protein', '', 212),
  ('icm', 'Laboratory', 'Body Fluid Analysis', 'Ascitic fluid glucose', '', 213),
  ('icm', 'Laboratory', 'Body Fluid Analysis', 'Ascitic fluid protein', '', 214),
  ('icm', 'Laboratory', 'Pancreatic Tests', 'Amylase', '', 215),
  ('icm', 'Laboratory', 'Pancreatic Tests', 'Lipase', '', 216),
  ('icm', 'Laboratory', 'Reproductive Hormone Profile', 'Follicle-stimulating hormone (FSH)', '', 217),
  ('icm', 'Laboratory', 'Reproductive Hormone Profile', 'Luteinizing hormone (LH)', '', 218),
  ('icm', 'Laboratory', 'Reproductive Hormone Profile', 'Estrogen', '', 219),
  ('icm', 'Laboratory', 'Reproductive Hormone Profile', 'Prolactin', '', 220),
  ('icm', 'Laboratory', 'Reproductive Hormone Profile', 'Progesterone', '', 221),
  ('icm', 'Laboratory', 'Reproductive Hormone Profile', 'Estradiol (E2)', '', 222),
  ('icm', 'Laboratory', 'Reproductive Hormone Profile', 'Free testosterone', '', 223),
  ('icm', 'Laboratory', 'Reproductive Hormone Profile', 'Total testosterone', '', 224),
  ('icm', 'Laboratory', 'B-hCG (Blood)', 'B-hCG quantitative', '', 225),
  ('icm', 'Laboratory', 'B-hCG (Blood)', 'B-hCG qualitative', '', 226),
  ('icm', 'Laboratory', 'Cardiac Markers', 'Troponin I', '', 227),
  ('icm', 'Laboratory', 'Cardiac Markers', 'Troponin T', '', 228),
  ('icm', 'Laboratory', 'Cardiac Markers', 'Creatine kinase-MB (CK-MB)', '', 229),
  ('icm', 'Laboratory', 'Cardiac Markers', 'B-type natriuretic peptide (BNP)', '', 230),
  ('icm', 'Laboratory', 'Cardiac Markers', 'N-terminal pro-BNP (NT-proBNP)', '', 231),
  ('icm', 'Laboratory', 'Diabetic Profile', 'Fasting blood glucose (FBG)', '', 232),
  ('icm', 'Laboratory', 'Diabetic Profile', 'Random blood glucose (RBG)', '', 233),
  ('icm', 'Laboratory', 'Diabetic Profile', 'Post-meal / post-prandial glucose (PG)', '', 234),
  ('icm', 'Laboratory', 'Diabetic Profile', 'Glycated hemoglobin (HbA1c)', '', 235),
  ('icm', 'Laboratory', 'Diabetic Profile', 'Oral glucose tolerance test (OGTT)', '', 236),
  ('icm', 'Laboratory', 'Vitamins', 'Vitamin D3', '', 237),
  ('icm', 'Laboratory', 'Vitamins', 'Vitamin D2', '', 238),
  ('icm', 'Laboratory', 'Vitamins', 'Vitamin B12', '', 239),
  ('icm', 'Laboratory', 'Tumor Markers', 'Free PSA (prostate-specific antigen)', '', 240),
  ('icm', 'Laboratory', 'Tumor Markers', 'Total PSA (prostate-specific antigen)', '', 241),
  ('icm', 'Laboratory', 'Tumor Markers', 'CA-125 (cancer antigen 125)', '', 242),
  ('icm', 'Laboratory', 'Tumor Markers', 'CEA (carcinoembryonic antigen)', '', 243),
  ('icm', 'Laboratory', 'Tumor Markers', 'CA 19-9 (carbohydrate antigen 19-9)', '', 244),
  ('icm', 'Laboratory', 'Tumor Markers', 'AFP (alpha-fetoprotein)', '', 245),
  ('icm', 'Laboratory', 'Tumor Markers', 'hCG (human chorionic gonadotropin)', '', 246),
  ('icm', 'Laboratory', 'Tumor Markers', 'CA 15-3 / CA 27.29', '', 247),
  ('icm', 'Laboratory', 'Parasitology Tests', 'Urine analysis', '', 248),
  ('icm', 'Laboratory', 'Parasitology Tests', 'Stool analysis', '', 249),
  ('icm', 'Laboratory', 'Parasitology Tests', 'Blood slide for parasites (BS)', '', 250),
  ('icm', 'Laboratory', 'Parasitology Tests', 'Occult blood test', '', 251),
  ('icm', 'Laboratory', 'Parasitology Tests', 'MRDT', '', 252),
  ('icm', 'Laboratory', 'Parasitology Tests', 'Stool for ova and cysts', '', 253),
  ('icm', 'Laboratory', 'Parasitology Tests', 'Stool elastase', '', 254),
  ('icm', 'Laboratory', 'Culture & Sensitivity', 'High vaginal swab (HVS) culture/sensitivity', '', 255),
  ('icm', 'Laboratory', 'Culture & Sensitivity', 'Blood C/S', '', 256),
  ('icm', 'Laboratory', 'Culture & Sensitivity', 'Pus C/S', '', 257),
  ('icm', 'Laboratory', 'Culture & Sensitivity', 'Urine C/S', '', 258),
  ('icm', 'Laboratory', 'Culture & Sensitivity', 'Stool C/S', '', 259),
  ('icm', 'Laboratory', 'Culture & Sensitivity', 'CSF C/S', '', 260),
  ('icm', 'Laboratory', 'Culture & Sensitivity', 'Body fluids C/S', '', 261),
  ('icm', 'Laboratory', 'Immunology Tests', 'Lupus anticoagulant test', '', 262),
  ('icm', 'Laboratory', 'Immunology Tests', 'Anti-cardiolipin test', '', 263),
  ('icm', 'Laboratory', 'Immunology Tests', 'ANA (anti-nuclear antibodies)', '', 264),
  ('icm', 'Laboratory', 'Immunology Tests', 'Hepatitis B viral load', '', 265),
  ('icm', 'Laboratory', 'Immunology Tests', 'HIV viral load', '', 266),
  ('icm', 'Laboratory', 'Immunology Tests', 'Allergy test', '', 267),
  ('icm', 'Laboratory', 'Other Tests', 'NIPT screening', '', 268),
  ('icm', 'Laboratory', 'Other Tests', 'Semen analysis', '', 269),
  ('icm', 'Laboratory', 'Other Tests', 'Pap smear', '', 270),
  ('icm', 'Cardiology', 'General', 'Cardiology consultation', 'The clinic decides what is needed', 271),
  ('icm', 'Cardiology', 'Diagnostic Testing & Heart Monitoring', 'Electrocardiogram (ECG)', 'rapid electrical heart-rhythm screening', 272),
  ('icm', 'Cardiology', 'Diagnostic Testing & Heart Monitoring', 'Adult echocardiography', 'detailed ultrasound imaging of heart structure and pumping function', 273),
  ('icm', 'Cardiology', 'Diagnostic Testing & Heart Monitoring', 'Holter monitoring', 'continuous heart-rhythm tracking for fast or irregular heartbeats', 274),
  ('icm', 'Cardiology', 'Diagnostic Testing & Heart Monitoring', 'Ambulatory blood pressure monitoring', 'extended tracking for suspected or unclear hypertension', 275),
  ('icm', 'Cardiology', 'Diagnostic Testing & Heart Monitoring', 'Exercise ECG (stress test)', 'heart evaluation during physical exertion for suspected chest pain', 276),
  ('icm', 'Cardiology', 'Diagnostic Testing & Heart Monitoring', 'Cardiac fitness assessment', 'targeted cardiovascular evaluation for athletes and active individuals', 277),
  ('icm', 'Cardiology', 'Chest Pain & Cardiac Interventions', 'Chest pain evaluation', 'assessment and management of cardiac and non-cardiac chest pain', 278),
  ('icm', 'Cardiology', 'Chest Pain & Cardiac Interventions', 'Cardiac chest pain treatment', 'targeted medical care for heart-related chest pain', 279),
  ('icm', 'Cardiology', 'Chest Pain & Cardiac Interventions', 'Cardiac catheterisation for chronic chest pain that does not respond to standard treatment', '', 280),
  ('icm', 'Cardiology', 'Chest Pain & Cardiac Interventions', 'Urgent cardiac catheterisation', 'rapid intervention for life-threatening heart attacks', 281),
  ('icm', 'Cardiology', 'Risk Factors & Preventive Care', 'Hypertension care', 'screening, ongoing management and follow-up for high blood pressure', 282),
  ('icm', 'Cardiology', 'Risk Factors & Preventive Care', 'Cholesterol management', 'evaluation, treatment and long-term follow-up', 283),
  ('icm', 'Cardiology', 'Specialised & Long-Term Heart Care', 'Heart failure management', 'structured care and follow-up to support heart function and quality of life', 284),
  ('icm', 'Cardiology', 'Specialised & Long-Term Heart Care', 'Valve disease care', 'monitoring and long-term management of heart-valve conditions', 285),
  ('icm', 'Cardiology', 'Specialised & Long-Term Heart Care', 'Arrhythmia management', 'diagnosis and ongoing care for irregular heartbeats', 286),
  ('icm', 'Cardiology', 'Specialised & Long-Term Heart Care', 'Cardio-obstetrics', 'care for pregnant women with heart conditions', 287),
  ('icm', 'Gastroenterology', 'General', 'Gastroenterology consultation', 'The clinic decides what is needed', 288),
  ('icm', 'Gastroenterology', 'Gastroenterology & Hepatology', 'Diagnosis and treatment of acute and chronic gastrointestinal disorders', '', 289),
  ('icm', 'Gastroenterology', 'Gastroenterology & Hepatology', 'Liver cirrhosis', '', 290),
  ('icm', 'Gastroenterology', 'Gastroenterology & Hepatology', 'Inflammatory bowel disease', '', 291),
  ('icm', 'Gastroenterology', 'Tropical & Infectious Diseases', 'Hepatitis B', 'diagnosis, treatment and follow-up', 292),
  ('icm', 'Gastroenterology', 'Tropical & Infectious Diseases', 'Hepatitis C', 'diagnosis, treatment and follow-up', 293),
  ('icm', 'Gastroenterology', 'Tropical & Infectious Diseases', 'Hepatitis A', 'diagnosis, treatment and follow-up', 294),
  ('icm', 'Gastroenterology', 'Tropical & Infectious Diseases', 'HIV', 'diagnosis, treatment and follow-up', 295),
  ('icm', 'Gastroenterology', 'Tropical & Infectious Diseases', 'Malaria', 'diagnosis and treatment', 296),
  ('icm', 'Gastroenterology', 'Tropical & Infectious Diseases', 'Dengue', 'diagnosis and treatment', 297),
  ('icm', 'Gastroenterology', 'Tropical & Infectious Diseases', 'Tuberculosis', 'diagnosis and treatment', 298),
  ('icm', 'Gastroenterology', 'Tropical & Infectious Diseases', 'Other tropical diseases', 'diagnosis and treatment', 299),
  ('icm', 'Gastroenterology', 'Upper GI Endoscopy (Gastroscopy)', 'Peptic ulcer disease', '', 300),
  ('icm', 'Gastroenterology', 'Upper GI Endoscopy (Gastroscopy)', 'Gastroesophageal reflux disease (GERD) and esophagitis', '', 301),
  ('icm', 'Gastroenterology', 'Upper GI Endoscopy (Gastroscopy)', 'Esophageal varices', '', 302),
  ('icm', 'Gastroenterology', 'Upper GI Endoscopy (Gastroscopy)', 'Upper GI bleeding', '', 303),
  ('icm', 'Gastroenterology', 'Upper GI Endoscopy (Gastroscopy)', 'Dyspepsia', '', 304),
  ('icm', 'Gastroenterology', 'Upper GI Endoscopy (Gastroscopy)', 'Esophageal strictures', '', 305),
  ('icm', 'Gastroenterology', 'Lower GI Endoscopy (Colonoscopy)', 'Colorectal cancer screening', '', 306),
  ('icm', 'Gastroenterology', 'Lower GI Endoscopy (Colonoscopy)', 'Evaluation of lower GI bleeding', '', 307),
  ('icm', 'Gastroenterology', 'Lower GI Endoscopy (Colonoscopy)', 'Diagnosis and management of colon polyps', '', 308),
  ('icm', 'Gastroenterology', 'Lower GI Endoscopy (Colonoscopy)', 'Inflammatory bowel disease assessment', '', 309),
  ('icm', 'Gastroenterology', 'Lower GI Endoscopy (Colonoscopy)', 'Colonic tumor resection', '', 310),
  ('icm', 'Gastroenterology', 'ERCP', 'Common bile duct stones', '', 311),
  ('icm', 'Gastroenterology', 'ERCP', 'Obstructive jaundice', '', 312),
  ('icm', 'Gastroenterology', 'ERCP', 'Cholangitis', '', 313),
  ('icm', 'Gastroenterology', 'ERCP', 'Benign and malignant biliary strictures', '', 314),
  ('icm', 'Gastroenterology', 'ERCP', 'Pancreatic duct disorders', '', 315),
  ('icm', 'Gastroenterology', 'EUS (Endoscopic Ultrasound)', 'Evaluation of pancreatic masses', '', 316),
  ('icm', 'Gastroenterology', 'EUS (Endoscopic Ultrasound)', 'Biliary lesions', '', 317),
  ('icm', 'Gastroenterology', 'EUS (Endoscopic Ultrasound)', 'Subepithelial GI tumors', '', 318),
  ('icm', 'Gastroenterology', 'EUS (Endoscopic Ultrasound)', 'Staging of gastrointestinal malignancies', '', 319),
  ('icm', 'Gastroenterology', 'EMR & ESD', 'Removal of early gastrointestinal cancers', '', 320),
  ('icm', 'Gastroenterology', 'EMR & ESD', 'Large polyps', '', 321),
  ('icm', 'Gastroenterology', 'EMR & ESD', 'Barrett’s-related lesions', '', 322),
  ('icm', 'Gastroenterology', 'EMR & ESD', 'Colonic tumors', '', 323),
  ('icm', 'Gastroenterology', 'Stenting, PEG & GI Bleeding', 'Esophageal, duodenal and colonic stenting for malignant or benign strictures', '', 324),
  ('icm', 'Gastroenterology', 'Stenting, PEG & GI Bleeding', 'PEG tube insertion for long-term enteral feeding', '', 325),
  ('icm', 'Gastroenterology', 'Stenting, PEG & GI Bleeding', 'Emergency endoscopic control of upper and lower GI bleeding', '', 326),
  ('icm', 'Gastroenterology', 'Diagnostic & Interventional Ultrasound', 'Abdominal ultrasound', '', 327),
  ('icm', 'Gastroenterology', 'Diagnostic & Interventional Ultrasound', 'Ultrasound-guided liver biopsy', '', 328),
  ('icm', 'Gastroenterology', 'Diagnostic & Interventional Ultrasound', 'Pleural tapping', '', 329),
  ('icm', 'Gastroenterology', 'Diagnostic & Interventional Ultrasound', 'Paracentesis', '', 330),
  ('icm', 'Gastroenterology', 'Diagnostic & Interventional Ultrasound', 'Central venous line insertion', '', 331),
  ('icm', 'Gastroenterology', 'Obesity Management', 'Gastric balloon placement for weight loss', '', 332),
  ('icm', 'Gastroenterology', 'Obesity Management', 'Other endoscopic obesity procedures combined with medical and dietary management', '', 333)
on conflict (clinic, department, category, name) do nothing;

-- Make the API notice the new tables.
notify pgrst, 'reload schema';
