-- When to send a task's reminder. Tasks made before this get the app's default: on the day at 9:00.
-- remind_at is minutes after midnight on the phone's own clock.
alter table public.tasks
  add column remind text not null default 'day' constraint tasks_remind_check check (remind in ('day', 'before', 'none')),
  add column remind_at smallint not null default 540 constraint tasks_remind_at_check check (remind_at between 0 and 1439);
