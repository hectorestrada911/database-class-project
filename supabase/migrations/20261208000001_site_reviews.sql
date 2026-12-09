-- Notes from people who try the site. The browser cannot read this table.
-- The server inserts with the database connection, and we read the rows later.

create table if not exists site_reviews (
  review_id  bigint generated always as identity primary key,
  body       text not null check (char_length(btrim(body)) between 2 and 2000),
  email      text,
  created_at timestamptz not null default now()
);

alter table site_reviews enable row level security;
revoke all on site_reviews from public, anon, authenticated;
