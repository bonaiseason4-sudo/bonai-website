-- Small, bounded inventory. The growing history lives outside the snapshot.
CREATE TABLE gardens (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot) AND json_extract(snapshot, '$.balance') >= 0)
);
CREATE TABLE garden_coins (
  user_id TEXT NOT NULL REFERENCES gardens(user_id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK(reason IN ('welcome','seed','water','buy')),
  reference TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount <> 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, revision),
  UNIQUE (user_id, reason, reference)
);
