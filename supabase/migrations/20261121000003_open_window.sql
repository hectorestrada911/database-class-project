-- The search window is 180 days. This view was still hiding anything older than 30,
-- so those rows were found and then dropped before the page could show them.

create or replace view v_open_jobs as
select j.job_id, j.title, j.location, j.is_remote, j.level, j.url, j.posted_at,
       c.company_id, c.name as company, c.ats,
       round(extract(epoch from now() - j.posted_at) / 3600)::int as hours_ago
from jobs j
join companies c using (company_id)
where j.is_open and j.posted_at > now() - interval '180 days';
