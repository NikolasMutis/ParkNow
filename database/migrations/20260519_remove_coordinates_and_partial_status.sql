alter table public.parking_lots
drop column if exists latitude,
drop column if exists longitude;

drop index if exists public.parking_lots_location_idx;

create or replace view public.parking_lots_public as
select
  id,
  name,
  address,
  zone,
  phone,
  schedule,
  rates,
  total_spaces,
  available_spaces,
  image_url,
  updated_at
from public.parking_lots
where is_active = true
  and approval_status = 'aprobado';
