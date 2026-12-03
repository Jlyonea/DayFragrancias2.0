-- Unisex perfumes (shown in both the male and the female catalogs). Only the gender check is replaced; no data is removed.
do $$
declare
  constraint_name text;
begin
  for constraint_name in
	select conname
	from pg_constraint
	where conrelid = 'public.perfumes'::regclass
	  and contype = 'c'
	  and pg_get_constraintdef(oid) ilike '%gender%'
  loop
	execute format('alter table public.perfumes drop constraint %I', constraint_name);
  end loop;
end
$$;

alter table public.perfumes
  add constraint perfumes_gender_check check (gender in ('Male', 'Female', 'Unisex'));
