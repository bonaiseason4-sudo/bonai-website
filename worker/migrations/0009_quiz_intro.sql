-- A note shown at the top of a quiz, above the questions (e.g. what a word means). Not a question: nothing to answer.
ALTER TABLE quizzes ADD COLUMN intro TEXT;
