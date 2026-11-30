-- Seed: the real setup I test against, not demo results.
-- One org, the three public demo agents on aethexai.com, and the repeatable test script.
-- No calls are seeded: every call in the app comes from a real recording.
-- Fixed ids so the upload form and scripts can refer to them.

insert into public.organizations (id, name) values
  ('00000000-0000-4000-8000-000000000001', 'Karim''s test call centre');

insert into public.agents (id, org_id, name, description) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000001',
   'Aya', 'AethexAI website demo agent. Greets in French, speaks French and English.'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000001',
   'Femi', 'AethexAI website demo agent. Speaks Nigerian English and Pidgin.'),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-000000000001',
   'Wairimu', 'AethexAI website demo agent. Speaks Swahili and English.');

-- Version 1 = the agent as I found it. Its real settings aren't visible without an API key,
-- so config stays empty instead of guessing.
insert into public.agent_versions (id, org_id, agent_id, version_number, kind, note) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-0000000000a1', 1, 'observed', 'Website demo agent as observed on 2026-11-30.'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-0000000000a2', 1, 'observed', 'Website demo agent as observed on 2026-11-30.'),
  ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-0000000000a3', 1, 'observed', 'Website demo agent as observed on 2026-11-30.');

insert into public.test_scripts (id, org_id, name, steps) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000001', 'Script A', '[
    {"step": 1, "say": "Hi, I run a small call centre. What can your voice agents do for us?", "tests": "reply delay"},
    {"step": 2, "say": "Can you explain in detail how setting up an agent works?", "tests": "long agent turn"},
    {"step": 3, "say": "Sorry, wait, can you keep it short?", "when": "about 2 s into the answer", "tests": "interruption"},
    {"step": 4, "say": "mhm", "when": "while the agent talks", "tests": "backchannel (must not count)"},
    {"step": 5, "say": "Est-ce que vous pouvez continuer en français ?", "tests": "language switch (experimental)"},
    {"step": 6, "say": "Attendez, une autre question s''il vous plaît.", "when": "mid-answer", "tests": "interruption"},
    {"step": 7, "say": "Okay, back to English. Do you support Arabic?", "tests": "language switch (experimental)"},
    {"step": 8, "say": "Thanks, that''s all. Bye.", "tests": "clean end"}
  ]'::jsonb);
