CREATE TABLE IF NOT EXISTS enrichable.monid_spend_reservations (
 id text PRIMARY KEY,
 workspace_id text NOT NULL REFERENCES enrichable.workspaces(id),
 reserved_usd numeric NOT NULL CHECK (reserved_usd >= 0),
 actual_usd numeric,
 status text NOT NULL CHECK (status IN ('held','uncertain','settled','released')),
 run_id text,
 created_at bigint NOT NULL,
 updated_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS monid_spend_reservations_workspace_month
 ON enrichable.monid_spend_reservations (workspace_id, created_at DESC, status);
