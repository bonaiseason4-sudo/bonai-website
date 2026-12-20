-- A quiz can now sit on an ordinary lesson (shown as a card in the lesson's attachments, opening the quiz page),
-- not only on a quiz row. Since a lesson's visibility is the lesson's, a quiz gets its own show/hide switch.
-- Quizzes created from the site start hidden; existing ones stay visible.
ALTER TABLE quizzes ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1));
