-- A separate module: no changes to attendance, progress, points, shields or badges.
CREATE TABLE accountability_catalogs (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK(status IN ('DRAFT','PUBLISHED','CANCELLED')),
  effective_from TEXT UNIQUE,
  revision INTEGER NOT NULL DEFAULT 0, last_operation_id TEXT,
  base_catalog_id TEXT REFERENCES accountability_catalogs(id),
  created_by TEXT REFERENCES users(id),
  published_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  CHECK ((status = 'PUBLISHED' AND effective_from IS NOT NULL) OR status != 'PUBLISHED')
);
CREATE TABLE accountability_groups (
  catalog_id TEXT NOT NULL REFERENCES accountability_catalogs(id),
  id TEXT NOT NULL, label TEXT NOT NULL, layout TEXT NOT NULL CHECK(layout IN ('tiles','list')),
  sort_order INTEGER NOT NULL, archived INTEGER NOT NULL CHECK(archived IN (0,1)),
  PRIMARY KEY(catalog_id,id)
);
CREATE TABLE accountability_items (
  catalog_id TEXT NOT NULL, item_key TEXT NOT NULL, group_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('obligatory_prayer','prayer','quran','dhikr','good','general')),
  label TEXT NOT NULL, action_label TEXT NOT NULL, guidance TEXT NOT NULL DEFAULT '',
  weight INTEGER NOT NULL CHECK(weight BETWEEN 1 AND 100), sort_order INTEGER NOT NULL,
  excuse_allowed INTEGER NOT NULL CHECK(excuse_allowed IN (0,1)),
  recovery_days INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL CHECK(archived IN (0,1)),
  PRIMARY KEY(catalog_id,item_key),
  FOREIGN KEY(catalog_id,group_id) REFERENCES accountability_groups(catalog_id,id),
  CHECK(kind != 'obligatory_prayer' OR excuse_allowed = 0),
  CHECK(item_key NOT IN ('prayer_fajr','prayer_dhuhr','prayer_asr','prayer_maghrib','prayer_isha') OR (kind = 'obligatory_prayer' AND excuse_allowed = 0)),
  CHECK(recovery_days = 0 OR (item_key = 'quran_wird' AND kind = 'quran' AND recovery_days = 6))
);
CREATE TABLE accountability_item_content (
  catalog_id TEXT NOT NULL, item_key TEXT NOT NULL, id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('GUIDANCE','DHIKR','VIRTUE')),
  body TEXT NOT NULL, source TEXT NOT NULL DEFAULT '', reviewed INTEGER NOT NULL CHECK(reviewed IN (0,1)),
  sort_order INTEGER NOT NULL, reviewed_by TEXT REFERENCES users(id), reviewed_at TEXT,
  PRIMARY KEY(catalog_id,item_key,id),
  FOREIGN KEY(catalog_id,item_key) REFERENCES accountability_items(catalog_id,item_key)
);
CREATE TABLE accountability_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  started_on TEXT NOT NULL, paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1))
);
CREATE TABLE accountability_days (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  local_date TEXT NOT NULL, catalog_id TEXT NOT NULL REFERENCES accountability_catalogs(id),
  revision INTEGER NOT NULL DEFAULT 0, last_operation_id TEXT, expires_on TEXT NOT NULL,
  PRIMARY KEY(user_id,local_date), UNIQUE(user_id,local_date,catalog_id)
);
CREATE INDEX accountability_expiry ON accountability_days(expires_on);
CREATE TABLE accountability_entries (
  user_id TEXT NOT NULL, local_date TEXT NOT NULL, catalog_id TEXT NOT NULL, item_key TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('ON_DAY','RECOVERY')), performed_on TEXT NOT NULL, recorded_at TEXT NOT NULL,
  PRIMARY KEY(user_id,local_date,item_key),
  FOREIGN KEY(user_id,local_date,catalog_id) REFERENCES accountability_days(user_id,local_date,catalog_id) ON DELETE CASCADE,
  FOREIGN KEY(catalog_id,item_key) REFERENCES accountability_items(catalog_id,item_key),
  CHECK((mode='ON_DAY' AND performed_on=local_date) OR (mode='RECOVERY' AND item_key='quran_wird' AND performed_on>local_date))
);
CREATE TABLE accountability_excuses (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, local_date TEXT NOT NULL, catalog_id TEXT NOT NULL, item_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED','WITHDRAWN')),
  reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 500), response TEXT NOT NULL DEFAULT '' CHECK(length(response)<=500),
  revision INTEGER NOT NULL DEFAULT 0, submitted_at TEXT NOT NULL, reviewed_at TEXT, reviewer_id TEXT REFERENCES users(id),
  FOREIGN KEY(user_id,local_date,catalog_id) REFERENCES accountability_days(user_id,local_date,catalog_id) ON DELETE CASCADE,
  FOREIGN KEY(catalog_id,item_key) REFERENCES accountability_items(catalog_id,item_key),
  CHECK(item_key NOT IN ('prayer_fajr','prayer_dhuhr','prayer_asr','prayer_maghrib','prayer_isha'))
);
CREATE UNIQUE INDEX accountability_active_excuse ON accountability_excuses(user_id,local_date,item_key) WHERE status IN ('PENDING','APPROVED');
CREATE INDEX accountability_excuse_inbox ON accountability_excuses(status,submitted_at);
CREATE TABLE accountability_excuse_reviews (
  id TEXT PRIMARY KEY, excuse_id TEXT NOT NULL REFERENCES accountability_excuses(id) ON DELETE CASCADE,
  reviewer_id TEXT NOT NULL REFERENCES users(id), from_status TEXT NOT NULL, to_status TEXT NOT NULL,
  response TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE accountability_followups (
  id TEXT PRIMARY KEY, excuse_id TEXT NOT NULL REFERENCES accountability_excuses(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id), note TEXT NOT NULL CHECK(length(note)<=500),
  agreed_action TEXT NOT NULL CHECK(length(agreed_action)<=500), next_review_on TEXT, created_at TEXT NOT NULL
);
-- Bootstrap only via an explicit operator grant. A content admin does not gain access to excuses.
CREATE TABLE accountability_staff_permissions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  program_manager INTEGER NOT NULL DEFAULT 0 CHECK(program_manager IN (0,1)),
  catalog_edit INTEGER NOT NULL DEFAULT 0 CHECK(catalog_edit IN (0,1)),
  catalog_publish INTEGER NOT NULL DEFAULT 0 CHECK(catalog_publish IN (0,1))
);
CREATE TABLE accountability_mentor_assignments (
  student_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mentor_id TEXT NOT NULL REFERENCES users(id), assigned_by TEXT NOT NULL REFERENCES users(id), assigned_at TEXT NOT NULL,
  CHECK(student_id != mentor_id)
);
CREATE TABLE accountability_deletion_requests (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_at TEXT NOT NULL, due_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('PENDING','COMPLETED')),
  processed_at TEXT, processor_id TEXT REFERENCES users(id), operation_id TEXT
);
CREATE UNIQUE INDEX accountability_pending_deletion ON accountability_deletion_requests(user_id) WHERE status='PENDING';
CREATE TABLE accountability_access_log (
  id TEXT PRIMARY KEY, actor_id TEXT NOT NULL REFERENCES users(id), subject_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE accountability_catalog_audit (
  id TEXT PRIMARY KEY, catalog_id TEXT NOT NULL REFERENCES accountability_catalogs(id), actor_id TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL, created_at TEXT NOT NULL
);

-- Initial definitions only. Religious texts/virtues are deliberately left for the religious team.
INSERT INTO accountability_catalogs(id,status,effective_from,created_at) VALUES('initial','PUBLISHED','1970-01-01','1970-01-01T00:00:00Z');
INSERT INTO accountability_groups VALUES
 ('initial','prayers','صلواتي','tiles',0,0),('initial','awrad','أورادي','list',1,0);
INSERT INTO accountability_items VALUES
 ('initial','prayer_fajr','prayers','obligatory_prayer','الفجر','صلّيت','',10,0,0,0,0),
 ('initial','prayer_dhuhr','prayers','obligatory_prayer','الظهر','صلّيت','',10,1,0,0,0),
 ('initial','prayer_asr','prayers','obligatory_prayer','العصر','صلّيت','',10,2,0,0,0),
 ('initial','prayer_maghrib','prayers','obligatory_prayer','المغرب','صلّيت','',10,3,0,0,0),
 ('initial','prayer_isha','prayers','obligatory_prayer','العشاء','صلّيت','',10,4,0,0,0),
 ('initial','quran_wird','awrad','quran','ورد القرآن','قرأت وردي','نحو ٥ دقائق قراءة أو ترديد',20,5,1,6,0),
 ('initial','morning_adhkar','awrad','dhikr','أذكار الصباح','قرأت الأذكار','المجموعة المختصرة يحددها الفريق الشرعي.',10,6,1,0,0),
 ('initial','evening_adhkar','awrad','dhikr','أذكار المساء','قرأت الأذكار','المجموعة المختصرة يحددها الفريق الشرعي.',10,7,1,0,0),
 ('initial','good_deed','awrad','good','عمل خير','عملت خيرًا','باختيارك دون كتابة تفاصيل.',10,8,1,0,0);
