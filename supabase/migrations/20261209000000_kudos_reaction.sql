-- One-tap kudos becomes the main reaction (v3 step 3); long-press still offers the other four.
alter table public.reactions drop constraint reactions_emoji_check;
alter table public.reactions
  add constraint reactions_emoji_check check (emoji in ('kudos', 'fire', 'muscle', 'shield', 'skull'));
