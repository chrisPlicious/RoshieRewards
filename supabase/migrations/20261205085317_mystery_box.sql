-- Rewards: a mystery box beside the prize wheel.
-- Each prize now belongs to the wheel or to the box, and the board remembers which prize game kids play
-- ('wheel', 'box', or 'both' = the kid picks). Additive only: every existing prize stays on the wheel.
alter table public.prizes
  add column kind text not null default 'wheel' check (kind in ('wheel', 'box'));

alter table public.boards
  add column reward_game text not null default 'both' check (reward_game in ('wheel', 'box', 'both'));
