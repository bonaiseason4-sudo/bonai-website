-- اختبار درس «صفة الوضوء» (AL_FIQH_04) في قائمة الفقه.
-- The quiz sits on the lesson: a card in its attachments opens /playlist/AL_FIQH/quiz/AL_FIQH_04.
-- Needs migration 0010 (question types, ungraded questions). Run once:
--   npx wrangler d1 execute bunay --remote --file seed/quiz_sifat_al_wudu.sql
-- Questions 2, 3, 4 (ungraded), 5, 6, 7, 8, 10, 12 (typed, 2 marks) of اختبار الطهارة (04): 9 marks.
-- Starts hidden: review it, then press «إظهار للطلاب».

INSERT INTO quizzes (id, playlist_id, video_id, is_active) VALUES ('QUIZ_AL_FIQH_04', 'AL_FIQH', 'AL_FIQH_04', 0);

INSERT INTO quiz_questions (id, quiz_id, type, text, comment, weight, is_graded, sort_order) VALUES
('AL_FIQH_04_Q01', 'QUIZ_AL_FIQH_04', 'MCQ', 'من خلال سماعك للدرس، ما الفرق بين الشرط والركن؟', 'فالنية مثلًا شرط قبل الوضوء، وغسل الوجه ركن داخله.', 1, 1, 1),
('AL_FIQH_04_Q02', 'QUIZ_AL_FIQH_04', 'MCQ', 'من شروط الوضوء', NULL, 1, 1, 2),
('AL_FIQH_04_Q03', 'QUIZ_AL_FIQH_04', 'MCQ', 'هناك خلاف في حكم المضمضة والاستنشاق، هل هي واجبة أم مستحبة', 'الحنابلة يرونها واجبة، وجمهور العلماء يرونها مستحبة.', 1, 0, 3),
('AL_FIQH_04_Q04', 'QUIZ_AL_FIQH_04', 'MCQ', 'عند غسل اليدين إلى المرفقين يجب غسل المرفقين وجوبًا', 'فالمرفقان داخلان في غسل اليدين.', 1, 1, 4),
('AL_FIQH_04_Q05', 'QUIZ_AL_FIQH_04', 'MCQ', 'من فروض الوضوء', 'أما التسمية وغسل الكفين ثلاثًا في أول الوضوء فمن المستحبات.', 1, 1, 5),
('AL_FIQH_04_Q06', 'QUIZ_AL_FIQH_04', 'MCQ', 'ما معنى الموالاة في الوضوء؟', 'أي لا تترك وقتًا طويلًا بين غسل عضو والعضو الذي بعده.', 1, 1, 6),
('AL_FIQH_04_Q07', 'QUIZ_AL_FIQH_04', 'MCQ', 'لو ترك التسمية عمدًا يبطل الوضوء', 'التسمية مستحبة، والوضوء بدونها صحيح.', 1, 1, 7),
('AL_FIQH_04_Q08', 'QUIZ_AL_FIQH_04', 'MCQ', 'استعمال السواك عند الوضوء', 'قال النبي ﷺ: «لولا أن أشقّ على أمتي لأمرتهم بالسواك مع كل وضوء».', 1, 1, 8),
('AL_FIQH_04_Q09', 'QUIZ_AL_FIQH_04', 'COMPLETE', 'أكمل: الذكر بعد الفراغ من الوضوء هو _____', 'ويمكنك أن تزيد بعده: «اللهم اجعلني من التوابين واجعلني من المتطهرين».', 2, 1, 9);

INSERT INTO quiz_options (id, question_id, text, is_correct, sort_order) VALUES
('AL_FIQH_04_Q01_A', 'AL_FIQH_04_Q01', 'غالبًا الشرط يكون خارج العمل والركن يكون داخل العمل', 1, 0),
('AL_FIQH_04_Q01_B', 'AL_FIQH_04_Q01', 'غالبًا الشرط يكون داخل العمل والركن يكون خارج العمل', 0, 1),
('AL_FIQH_04_Q01_C', 'AL_FIQH_04_Q01', 'لا فرق بينهما', 0, 2),
('AL_FIQH_04_Q02_A', 'AL_FIQH_04_Q02', 'الإسلام والعقل', 0, 0),
('AL_FIQH_04_Q02_B', 'AL_FIQH_04_Q02', 'النية', 0, 1),
('AL_FIQH_04_Q02_C', 'AL_FIQH_04_Q02', 'إزالة ما يمنع وصول الماء إلى البشرة', 0, 2),
('AL_FIQH_04_Q02_D', 'AL_FIQH_04_Q02', 'جميع ما سبق', 1, 3),
('AL_FIQH_04_Q03_A', 'AL_FIQH_04_Q03', 'صح', 1, 0),
('AL_FIQH_04_Q03_B', 'AL_FIQH_04_Q03', 'خطأ', 0, 1),
('AL_FIQH_04_Q04_A', 'AL_FIQH_04_Q04', 'صح', 1, 0),
('AL_FIQH_04_Q04_B', 'AL_FIQH_04_Q04', 'خطأ', 0, 1),
('AL_FIQH_04_Q05_A', 'AL_FIQH_04_Q05', 'التسمية', 0, 0),
('AL_FIQH_04_Q05_B', 'AL_FIQH_04_Q05', 'غسل الوجه بالكامل', 1, 1),
('AL_FIQH_04_Q05_C', 'AL_FIQH_04_Q05', 'غسل الكفين ثلاثًا في أول الوضوء', 0, 2),
('AL_FIQH_04_Q05_D', 'AL_FIQH_04_Q05', 'جميع ما سبق', 0, 3),
('AL_FIQH_04_Q06_A', 'AL_FIQH_04_Q06', 'تقديم اليمنى', 0, 0),
('AL_FIQH_04_Q06_B', 'AL_FIQH_04_Q06', 'ترتيب الوضوء', 0, 1),
('AL_FIQH_04_Q06_C', 'AL_FIQH_04_Q06', 'غسل العضو عقب الذي قبله مباشرة', 1, 2),
('AL_FIQH_04_Q07_A', 'AL_FIQH_04_Q07', 'صح', 0, 0),
('AL_FIQH_04_Q07_B', 'AL_FIQH_04_Q07', 'خطأ', 1, 1),
('AL_FIQH_04_Q08_A', 'AL_FIQH_04_Q08', 'من المستحبات', 1, 0),
('AL_FIQH_04_Q08_B', 'AL_FIQH_04_Q08', 'من الفرائض', 0, 1),
('AL_FIQH_04_Q08_C', 'AL_FIQH_04_Q08', 'لا علاقة له بالوضوء، فليس بمستحب ولا فرض', 0, 2),
-- Accepted answers: with or without the du'a, «أن لا» or «ألا». The first one is shown to the student.
('AL_FIQH_04_Q09_A', 'AL_FIQH_04_Q09', 'أشهد أن لا إله إلا الله وحده لا شريك له وأشهد أن محمدًا عبده ورسوله', 1, 0),
('AL_FIQH_04_Q09_B', 'AL_FIQH_04_Q09', 'أشهد أن لا إله إلا الله وحده لا شريك له وأشهد أن محمدًا عبده ورسوله اللهم اجعلني من التوابين واجعلني من المتطهرين', 1, 1),
('AL_FIQH_04_Q09_C', 'AL_FIQH_04_Q09', 'أشهد ألا إله إلا الله وحده لا شريك له وأشهد أن محمدًا عبده ورسوله', 1, 2),
('AL_FIQH_04_Q09_D', 'AL_FIQH_04_Q09', 'أشهد ألا إله إلا الله وحده لا شريك له وأشهد أن محمدًا عبده ورسوله اللهم اجعلني من التوابين واجعلني من المتطهرين', 1, 3);
