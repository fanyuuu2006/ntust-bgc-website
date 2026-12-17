-- 活動範本由應用程式伺服器驗證幹部權限後讀寫，無瀏覽器端資料庫存取需求。
alter table public.event_templates enable row level security;

revoke all privileges on table public.event_templates from public, anon, authenticated;
grant select, insert, update, delete on table public.event_templates to service_role;
