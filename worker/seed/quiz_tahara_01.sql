-- اختبار درس الطهارة (TAHARA_01) في قائمة الفقه.
-- The quiz sits on the lesson itself: a card in the lesson's attachments opens /playlist/AL_FIQH/quiz/TAHARA_01.
-- Needs migration 0007 (quizzes.is_active). Run once:  npx wrangler d1 execute bunay --remote --file seed/quiz_tahara_01.sql
-- The quiz starts hidden (is_active = 0): review it in the site, then press «إظهار للطلاب» on the quiz page.

INSERT INTO quizzes (id, playlist_id, video_id, is_active) VALUES ('QUIZ_TAHARA_01', 'AL_FIQH', 'TAHARA_01', 0);

-- 1
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q01', 'QUIZ_TAHARA_01', 'رفع الحدث يشترط فيه النية', 'رفع الحدث (بالوضوء أو الغسل) عبادة، والعبادة لا تصح إلا بنية؛ لقول النبي ﷺ: «إنما الأعمال بالنيات».', 1, 1);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q01_A', 'TAHARA_01_Q01', 'صح', 1, NULL, 0),
('TAHARA_01_Q01_B', 'TAHARA_01_Q01', 'خطأ', 0, NULL, 1);

-- 2
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q02', 'QUIZ_TAHARA_01', 'زوال الخبث يشترط فيه النية', 'زوال الخبث (النجاسة) المقصود منه إزالة عين النجاسة، فلا يشترط فيه النية؛ فلو نزل المطر على ثوب نجس فأزال النجاسة طهر الثوب.', 1, 2);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q02_A', 'TAHARA_01_Q02', 'صح', 0, NULL, 0),
('TAHARA_01_Q02_B', 'TAHARA_01_Q02', 'خطأ', 1, NULL, 1);

-- 3
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q03', 'QUIZ_TAHARA_01', 'الماء الذي يصح به رفع الحدث', 'الماء الطهور هو الطاهر في نفسه المطهِّر لغيره، أما الماء الطاهر فطاهر في نفسه لكنه لا يرفع الحدث.', 1, 3);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q03_A', 'TAHARA_01_Q03', 'الماء الطهور', 1, NULL, 0),
('TAHARA_01_Q03_B', 'TAHARA_01_Q03', 'الماء الطاهر', 0, NULL, 1),
('TAHARA_01_Q03_C', 'TAHARA_01_Q03', 'الماء النجس', 0, NULL, 2);

-- 4
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q04', 'QUIZ_TAHARA_01', 'ماء البحر', 'قال النبي ﷺ عن البحر: «هو الطهور ماؤه، الحل ميتته».', 1, 4);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q04_A', 'TAHARA_01_Q04', 'طهور', 1, NULL, 0),
('TAHARA_01_Q04_B', 'TAHARA_01_Q04', 'طاهر', 0, NULL, 1),
('TAHARA_01_Q04_C', 'TAHARA_01_Q04', 'مختلف فيه', 0, NULL, 2);

-- 5
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q05', 'QUIZ_TAHARA_01', 'من أنواع الماء الطهور: ماء الأنهار والآبار والعيون', NULL, 1, 5);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q05_A', 'TAHARA_01_Q05', 'صح', 1, NULL, 0),
('TAHARA_01_Q05_B', 'TAHARA_01_Q05', 'خطأ', 0, NULL, 1);

-- 6
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q06', 'QUIZ_TAHARA_01', 'المباح هو ما ...', 'المباح هو ما استوى فعله وتركه، فلا ثواب ولا إثم فيه.', 1, 6);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q06_A', 'TAHARA_01_Q06', 'يثاب فاعله ولا يأثم تاركه', 0, NULL, 0),
('TAHARA_01_Q06_B', 'TAHARA_01_Q06', 'لا يثاب فاعله ولا يأثم تاركه', 1, NULL, 1),
('TAHARA_01_Q06_C', 'TAHARA_01_Q06', 'يثاب تاركه ولا يأثم فاعله', 0, NULL, 2),
('TAHARA_01_Q06_D', 'TAHARA_01_Q06', 'يثاب فاعله ويأثم تاركه', 0, NULL, 3);

-- 7
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q07', 'QUIZ_TAHARA_01', 'المستحب هو ما ...', 'المستحب فيه ثواب لمن فعله، ومن تركه فلا إثم عليه، بخلاف الواجب الذي يأثم تاركه.', 1, 7);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q07_A', 'TAHARA_01_Q07', 'يثاب فاعله ويأثم تاركه', 0, NULL, 0),
('TAHARA_01_Q07_B', 'TAHARA_01_Q07', 'لا يثاب فاعله ولا يأثم تاركه', 0, NULL, 1),
('TAHARA_01_Q07_C', 'TAHARA_01_Q07', 'يثاب فاعله ولا يأثم تاركه', 1, NULL, 2),
('TAHARA_01_Q07_D', 'TAHARA_01_Q07', 'يثاب تاركه ولا يأثم فاعله', 0, NULL, 3);

-- 8
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q08', 'QUIZ_TAHARA_01', 'المكروه هو ما ...', 'من ترك المكروه بنية امتثال أمر الله أُثيب، ومن فعله لم يأثم، بخلاف الحرام الذي يأثم فاعله.', 1, 8);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q08_A', 'TAHARA_01_Q08', 'يثاب تاركه (بنية) ولا يأثم فاعله', 1, NULL, 0),
('TAHARA_01_Q08_B', 'TAHARA_01_Q08', 'يثاب تاركه (بنية) ويأثم فاعله', 0, NULL, 1),
('TAHARA_01_Q08_C', 'TAHARA_01_Q08', 'يثاب فاعله ولا يأثم تاركه', 0, NULL, 2),
('TAHARA_01_Q08_D', 'TAHARA_01_Q08', 'لا يثاب فاعله ولا يأثم تاركه', 0, NULL, 3);

-- 9
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q09', 'QUIZ_TAHARA_01', 'الحدث الأصغر يزال بالوضوء', 'الحدث الأصغر (مثل البول والنوم) يرفعه الوضوء، والحدث الأكبر (مثل الجنابة) يرفعه الغسل.', 1, 9);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q09_A', 'TAHARA_01_Q09', 'صح', 1, NULL, 0),
('TAHARA_01_Q09_B', 'TAHARA_01_Q09', 'خطأ', 0, NULL, 1);

-- 10
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q10', 'QUIZ_TAHARA_01', 'الغسل هو: تعميمُ البدنِ بالماءِ بنيَّةِ إزالةِ الحدثِ الأكبر', NULL, 1, 10);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q10_A', 'TAHARA_01_Q10', 'صح', 1, NULL, 0),
('TAHARA_01_Q10_B', 'TAHARA_01_Q10', 'خطأ', 0, NULL, 1);

-- 11
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('TAHARA_01_Q11', 'QUIZ_TAHARA_01', 'الماء الطاهر يمكن استخدامه في زوال الخبث', 'العبرة في إزالة الخبث بزوال النجاسة، فبأي شيء زالت طهر المكان، ومنه الماء الطاهر. أما رفع الحدث فلا يصح إلا بالماء الطهور.', 1, 11);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('TAHARA_01_Q11_A', 'TAHARA_01_Q11', 'صح', 1, NULL, 0),
('TAHARA_01_Q11_B', 'TAHARA_01_Q11', 'خطأ', 0, NULL, 1);
