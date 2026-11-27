-- Run once after creating your account. Replace the UUID with the user ID
-- shown for your account in Supabase Dashboard > Authentication > Users.
-- This assigns the existing Phase 9 plot records only; later records are owned
-- automatically by the signed-in account.
update public.plots
set owner_id = 'd3fc4c8c-5955-4627-8132-18987ef2a6b0'::uuid
where owner_id is null;

-- After confirming every existing plot was assigned, optionally enforce NOT NULL:
-- alter table public.plots alter column owner_id set not null;
