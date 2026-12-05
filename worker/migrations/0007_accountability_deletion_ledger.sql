-- Minimal tombstones can be exported independently before a D1 restore.
-- Existing rows predate this lifecycle marker; new rows receive a precise timestamp in the model.
ALTER TABLE accountability_days ADD COLUMN created_at TEXT NOT NULL DEFAULT '1970-01-01T00:00:00.000Z';
ALTER TABLE accountability_settings ADD COLUMN started_at TEXT NOT NULL DEFAULT '1970-01-01T00:00:00.000Z';
ALTER TABLE accountability_days ADD COLUMN lifecycle_id TEXT NOT NULL DEFAULT 'legacy';
ALTER TABLE accountability_settings ADD COLUMN lifecycle_id TEXT NOT NULL DEFAULT 'legacy';
CREATE TABLE accountability_deletion_events (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  lifecycle_id TEXT NOT NULL,
  processed_at TEXT NOT NULL
);
