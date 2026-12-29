# Referral System

Referral system for International Eye Hospital, Hope IVF International and International Medical Center.

- **Doctors** sign up with the invitation link, sign in with phone or email, pick a service and send a referral. They can print it, download the PDF or send it to the patient on WhatsApp, and follow its status.
- **Marketing** (`/admin`) sees every referral, updates status, exports to Excel, and manages doctors, services, alerts and the team.
- The doctor never picks a hospital: each service belongs to one.

Next.js 16 on Vercel. Data and logins are in the Eye Clinic Supabase project, in a separate `referrals` schema.

## Go live

1. Supabase (Eye Clinic project) > SQL Editor: paste and run `supabase/setup.sql`. It is safe to run twice.
2. Supabase > Project Settings > API > Exposed schemas: add `referrals`. Keep the ones already there.
3. Vercel: set the variables in `.env.example`, then deploy.
4. First marketing login: `node --env-file=<production env file> scripts/create-staff.mjs "Name" email +255… https://site-address`
5. Email alerts: verify a domain in Resend, set `RESEND_API_KEY` and `EMAIL_FROM`, redeploy, then add addresses in Settings.

## Local

`supabase start`, then `npm run dev`. `.env.local` points at the local database.
Check before deploying: `npm run typecheck && npm run lint && npm run build`.
