-- «أكمل» questions: the student types the answer. MCQ stays the default.
-- A COMPLETE question's accepted answers are its quiz_options rows (all is_correct = 1); students never receive them before submitting.
ALTER TABLE quiz_questions ADD COLUMN type TEXT NOT NULL DEFAULT 'MCQ' CHECK (type IN ('MCQ', 'COMPLETE'));

-- 0 = the question is asked but worth no marks. A flag, because weight has CHECK (weight >= 1) and rebuilding the table to
-- drop it would cascade-delete the options. The API shows such a question with weight 0.
ALTER TABLE quiz_questions ADD COLUMN is_graded INTEGER NOT NULL DEFAULT 1 CHECK (is_graded IN (0, 1));

-- answer_text: what the student typed (COMPLETE; option_id is then ''). marks/max_marks: the answer's grade, frozen when
-- submitted; null on answers older than this migration (worked out from the option).
-- is_correct: kept beside marks because a question worth no marks still has a right answer. graded_at: set when an admin changed the marks.
ALTER TABLE quiz_answers ADD COLUMN answer_text TEXT;
ALTER TABLE quiz_answers ADD COLUMN marks INTEGER;
ALTER TABLE quiz_answers ADD COLUMN max_marks INTEGER;
ALTER TABLE quiz_answers ADD COLUMN is_correct INTEGER;
ALTER TABLE quiz_answers ADD COLUMN graded_at TEXT;
