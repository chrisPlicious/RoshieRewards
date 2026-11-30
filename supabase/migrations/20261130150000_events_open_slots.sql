-- Scheduler: "Open slot" events (free time a student can be booked into), counted as "Free" in the compact week list.
-- Widens the allowed kinds only; every existing event stays valid.
alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check
  check (kind in ('lesson', 'meeting', 'reminder', 'personal', 'other', 'open'));
