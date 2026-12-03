-- Projects created with "automatically expose new tables" turned off do not grant table privileges to the API roles, so the
-- Edge Functions (service role) got "permission denied" (42501). Grants only to service_role: anon/authenticated stay locked out.

grant usage on schema public to service_role;

grant select, insert, update, delete on
  public.catalog_versions,
  public.catalog_state,
  public.perfumes,
  public.perfume_sizes,
  public.catalog_drafts,
  public.photo_links,
  public.login_attempts
  to service_role;

grant usage, select on all sequences in schema public to service_role;
