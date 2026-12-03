-- Catalog of DayFragrancias: published versions (current + previous, for undo), spreadsheet previews, photo links and the seller
-- login attempts. Only the Edge Functions (service role) reach these tables: RLS is on and there are no policies.

create table public.catalog_versions (
  id bigint generated always as identity primary key,
  published_at timestamptz not null default now(),
  source_file_name text
);

create table public.catalog_state (
  id smallint primary key check (id = 1),
  current_version_id bigint null references public.catalog_versions (id),
  previous_version_id bigint null references public.catalog_versions (id)
);

insert into public.catalog_state (id) values (1);

create table public.perfumes (
  version_id bigint not null references public.catalog_versions (id) on delete cascade,
  id int not null,
  -- Spreadsheet order, so the site lists the perfumes as typed.
  position int not null,
  name text not null default '',
  brand text not null default '',
  gender text not null check (gender in ('Male', 'Female')),
  is_featured boolean not null default false,
  olfactory_family text not null default '',
  description text not null default '',
  concentration text not null default '',
  longevity text not null default '',
  projection text not null default '',
  seasons text[] not null default '{}',
  times_of_day text[] not null default '{}',
  top_notes text[] not null default '{}',
  heart_notes text[] not null default '{}',
  base_notes text[] not null default '{}',
  occasions text[] not null default '{}',
  -- Image cells as typed in the spreadsheet; resolved when the catalog is read, so photos uploaded later show up.
  bottle_image text null,
  box_image text null,
  primary key (version_id, id)
);

create table public.perfume_sizes (
  version_id bigint not null,
  perfume_id int not null,
  position int not null,
  label text not null,
  price numeric(10, 2) not null check (price > 0),
  stock int not null default 0 check (stock >= 0),
  primary key (version_id, perfume_id, position),
  foreign key (version_id, perfume_id) references public.perfumes (version_id, id) on delete cascade
);

create table public.catalog_drafts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  file_name text,
  perfumes jsonb not null default '[]'::jsonb,
  warnings jsonb not null default '[]'::jsonb
);

create index catalog_drafts_created_at_idx on public.catalog_drafts (created_at);

create table public.photo_links (
  photo text primary key,
  perfume_id int not null,
  slot text not null check (slot in ('Bottle', 'Box')),
  unique (perfume_id, slot)
);

create table public.login_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  attempted_at timestamptz not null default now()
);

create index login_attempts_ip_attempted_at_idx on public.login_attempts (ip, attempted_at);
create index login_attempts_attempted_at_idx on public.login_attempts (attempted_at);

alter table public.catalog_versions enable row level security;
alter table public.catalog_state enable row level security;
alter table public.perfumes enable row level security;
alter table public.perfume_sizes enable row level security;
alter table public.catalog_drafts enable row level security;
alter table public.photo_links enable row level security;
alter table public.login_attempts enable row level security;

-- Text array from a jsonb array of strings (anything else becomes an empty array).
create function public.jsonb_text_array(p_value jsonb)
returns text[]
language sql
immutable
set search_path = public
as $$
  select case
	when jsonb_typeof(p_value) = 'array'
	  then coalesce((select array_agg(item #>> '{}' order by ordinal)
					 from jsonb_array_elements(p_value) with ordinality as element (item, ordinal)
					 where jsonb_typeof(item) = 'string'), '{}')
	else '{}'::text[]
  end
$$;

-- Publishes a preview: new version from the draft, the replaced one kept as previous, older versions removed.
-- Errors: DF001 = draft missing or older than 1 day, DF002 = draft without perfumes.
create function public.publish_catalog(p_draft_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_draft public.catalog_drafts%rowtype;
  v_current bigint;
  v_new bigint;
  v_count int;
begin
  -- Serializes publish/undo.
  select current_version_id into v_current from public.catalog_state where id = 1 for update;

  select * into v_draft
  from public.catalog_drafts
  where id = p_draft_id and created_at >= now() - interval '1 day';
  if not found then
	raise exception 'A prévia expirou ou já foi publicada. Envie a planilha novamente.' using errcode = 'DF001';
  end if;

  if jsonb_typeof(v_draft.perfumes) <> 'array' or jsonb_array_length(v_draft.perfumes) = 0 then
	raise exception 'A prévia está vazia. Envie a planilha novamente.' using errcode = 'DF002';
  end if;

  insert into public.catalog_versions (source_file_name) values (v_draft.file_name) returning id into v_new;

  insert into public.perfumes (
	version_id, id, position, name, brand, gender, is_featured, olfactory_family, description, concentration, longevity, projection,
	seasons, times_of_day, top_notes, heart_notes, base_notes, occasions, bottle_image, box_image)
  select
	v_new,
	(perfume ->> 'id')::int,
	ordinal::int,
	coalesce(perfume ->> 'name', ''),
	coalesce(perfume ->> 'brand', ''),
	perfume ->> 'gender',
	coalesce((perfume ->> 'isFeatured')::boolean, false),
	coalesce(perfume ->> 'olfactoryFamily', ''),
	coalesce(perfume ->> 'description', ''),
	coalesce(perfume ->> 'concentration', ''),
	coalesce(perfume ->> 'longevity', ''),
	coalesce(perfume ->> 'projection', ''),
	public.jsonb_text_array(perfume -> 'seasons'),
	public.jsonb_text_array(perfume -> 'timesOfDay'),
	public.jsonb_text_array(perfume -> 'topNotes'),
	public.jsonb_text_array(perfume -> 'heartNotes'),
	public.jsonb_text_array(perfume -> 'baseNotes'),
	public.jsonb_text_array(perfume -> 'occasions'),
	perfume ->> 'bottleImagePath',
	perfume ->> 'boxImagePath'
  from jsonb_array_elements(v_draft.perfumes) with ordinality as item (perfume, ordinal);

  insert into public.perfume_sizes (version_id, perfume_id, position, label, price, stock)
  select
	v_new,
	(perfume ->> 'id')::int,
	size_ordinal::int,
	coalesce(size ->> 'label', ''),
	(size ->> 'price')::numeric(10, 2),
	coalesce((size ->> 'stock')::int, 0)
  from jsonb_array_elements(v_draft.perfumes) as item (perfume)
  cross join lateral jsonb_array_elements(
	case when jsonb_typeof(perfume -> 'sizes') = 'array' then perfume -> 'sizes' else '[]'::jsonb end
  ) with ordinality as sizes (size, size_ordinal);

  update public.catalog_state
  set previous_version_id = v_current, current_version_id = v_new
  where id = 1;

  -- Only the current and the previous version are kept (perfumes and sizes go with them by cascade).
  delete from public.catalog_versions
  where id <> v_new and (v_current is null or id <> v_current);

  delete from public.catalog_drafts where id = p_draft_id;

  select count(*) into v_count from public.perfumes where version_id = v_new;
  return v_count;
end;
$$;

-- Swaps the current and the previous version. Error DF003 = there is no previous version.
create function public.undo_catalog()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current bigint;
  v_previous bigint;
  v_count int;
begin
  select current_version_id, previous_version_id into v_current, v_previous
  from public.catalog_state where id = 1 for update;

  if v_previous is null then
	raise exception 'Não há versão anterior para restaurar.' using errcode = 'DF003';
  end if;

  update public.catalog_state
  set current_version_id = v_previous, previous_version_id = v_current
  where id = 1;

  select count(*) into v_count from public.perfumes where version_id = v_previous;
  return v_count;
end;
$$;

-- Replaces photo links in one transaction: removes the rows of p_remove, then inserts p_links ([{ photo, perfume_id, slot }]).
create function public.save_photo_links(p_remove text[], p_links jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.photo_links where photo = any (coalesce(p_remove, '{}'));

  insert into public.photo_links (photo, perfume_id, slot)
  select link ->> 'photo', (link ->> 'perfume_id')::int, link ->> 'slot'
  from jsonb_array_elements(case when jsonb_typeof(p_links) = 'array' then p_links else '[]'::jsonb end) as item (link)
  on conflict (photo) do update set perfume_id = excluded.perfume_id, slot = excluded.slot;
end;
$$;

revoke execute on function public.jsonb_text_array(jsonb) from public, anon, authenticated;
revoke execute on function public.publish_catalog(uuid) from public, anon, authenticated;
revoke execute on function public.undo_catalog() from public, anon, authenticated;
revoke execute on function public.save_photo_links(text[], jsonb) from public, anon, authenticated;
grant execute on function public.jsonb_text_array(jsonb) to service_role;
grant execute on function public.publish_catalog(uuid) to service_role;
grant execute on function public.undo_catalog() to service_role;
grant execute on function public.save_photo_links(text[], jsonb) to service_role;
