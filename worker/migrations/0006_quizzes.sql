-- In-site quizzes (MCQ, one correct option per question, one attempt per student).
-- A quiz lives on a quiz row (videos.is_quiz = 1) but its score belongs to the playlist:
-- playlist_id is copied from the video and kept in step when an admin moves the video.
CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON UPDATE CASCADE ON DELETE CASCADE,
  video_id TEXT NOT NULL UNIQUE REFERENCES videos(id) ON UPDATE CASCADE ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_quizzes_playlist ON quizzes (playlist_id);

-- comment: shown under the question after the student submits. weight: the marks a correct answer is worth.
CREATE TABLE IF NOT EXISTS quiz_questions (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON UPDATE CASCADE ON DELETE CASCADE,
  text TEXT NOT NULL,
  comment TEXT,
  weight INTEGER NOT NULL DEFAULT 1 CHECK (weight >= 1),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions (quiz_id);

-- Exactly one option per question has is_correct = 1 (checked by the API). comment: optional note after submit.
CREATE TABLE IF NOT EXISTS quiz_options (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES quiz_questions(id) ON UPDATE CASCADE ON DELETE CASCADE,
  text TEXT NOT NULL,
  is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
  comment TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_quiz_options_question ON quiz_options (question_id);

-- One attempt per student per quiz. The score is frozen when submitted: later edits to the
-- questions never change it. correct/total count questions; score/max_score sum their weights.
-- points = score × RULES.QUIZ_POINTS_PER_MARK (src/lib/progress.ts) at submit time.
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON UPDATE CASCADE ON DELETE CASCADE,
  correct INTEGER NOT NULL,
  total INTEGER NOT NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  points INTEGER NOT NULL,
  submitted_at TEXT NOT NULL,
  UNIQUE (user_id, quiz_id)
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz ON quiz_attempts (quiz_id);

-- The student's choices. No foreign keys to questions/options on purpose:
-- deleting a question later must not break old attempts.
CREATE TABLE IF NOT EXISTS quiz_answers (
  attempt_id TEXT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  option_id TEXT NOT NULL,
  PRIMARY KEY (attempt_id, question_id)
);
