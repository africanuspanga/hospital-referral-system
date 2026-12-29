@AGENTS.md

See README.md for what this is and how to deploy it. Private handoff notes, including where we stopped, are in `CLAUDE.local.md` on the owner's Mac.

- The database is shared with the live Eye Clinic website. Only touch the `referrals` schema, never `public`.
- `db()` in `src/lib/supabase.ts` bypasses all database checks. Call `requireDoctor()` / `requireStaff()` first in every page, action and route, and filter by `doctor_id` for doctors.
- Never set `app_metadata.role` on a login: `role: "admin"` there opens the Eye website's CMS. Roles live in `referrals.profiles`.
- `staff_notes` must never reach a doctor or a patient slip.
- After editing `supabase/migrations`, rebuild `supabase/setup.sql` (all migrations joined, plus the final `notify`).
- Plain copy, sentence case, no em dashes. Named "Referral System". Design follows the ICM website: navy buttons, brand red for the main action, Plus Jakarta Sans; the slip is the one decorative element.
- Test version: Vercel project `hospital-referral-demo` (this folder is linked to it) runs with `DEMO_MODE=1`, made-up data and no login. The role comes from the address: `hospital-referral-marketing.vercel.app` or `hospital-referral-doctor.vercel.app`. Its data is one private Blob file (`src/lib/demo.ts`); delete `demo/state.json` to reset it. Never add Supabase keys to that project. The real system needs its own Vercel project.
