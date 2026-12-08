-- Defense in depth for the private provider-usage ledger.
-- No client policies are added: only trusted service-role / owner functions should access this table.
-- Do not use FORCE ROW LEVEL SECURITY: reserve_provider_credit is SECURITY DEFINER and owned by postgres.
ALTER TABLE private.provider_usage_monthly ENABLE ROW LEVEL SECURITY;
