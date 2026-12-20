-- اختبار درس «آداب قضاء الحاجة وسنن الفطرة» (QADAA_AL_HAGA) في قائمة الفقه.
-- The quiz sits on the lesson: a card in its attachments opens /playlist/AL_FIQH/quiz/QADAA_AL_HAGA.
-- Needs migrations 0007 (quizzes.is_active) and 0009 (quizzes.intro). Run once:
--   npx wrangler d1 execute bunay --remote --file seed/quiz_qadaa_al_haga.sql
-- Questions 1, 2, 3, 5, 6, 7 (سنن → آداب), 8, 9, 10 of اختبار الطهارة (03). Starts hidden: review it, then press «إظهار للطلاب».

INSERT INTO quizzes (id, playlist_id, video_id, is_active, intro) VALUES ('QUIZ_QADAA_AL_HAGA', 'AL_FIQH', 'QADAA_AL_HAGA', 0, 'معنى « يُجزئ » : يكفي ويصح.
يعني إذا فعلت العمل بهذه الطريقة فقد أدّيت المطلوب ولا تحتاج إلى إعادته.
و«لا يُجزئ»: لا يكفي، فيجب أن تعيده بطريقة صحيحة.');

-- 1
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q01', 'QUIZ_QADAA_AL_HAGA', 'الاستجمار يُجزئ عن الاستنجاء حتى مع وجود الماء', 'الاستجمار بالحجارة ونحوها يكفي وحده ولو كان الماء موجودًا، والجمع بينهما أفضل.', 1, 1);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q01_A', 'QADAA_AL_HAGA_Q01', 'صح', 1, NULL, 0),
('QADAA_AL_HAGA_Q01_B', 'QADAA_AL_HAGA_Q01', 'خطأ', 0, NULL, 1);

-- 2
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q02', 'QUIZ_QADAA_AL_HAGA', 'من شروط الاستجمار أن يكون بطاهرٍ مباحٍ مُنقٍ', 'فلا يصح بشيء نجس، ولا بما نُهي عنه كالعظم والروث والطعام، ولا بشيء أملس لا يُزيل النجاسة.', 1, 2);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q02_A', 'QADAA_AL_HAGA_Q02', 'صح', 1, NULL, 0),
('QADAA_AL_HAGA_Q02_B', 'QADAA_AL_HAGA_Q02', 'خطأ', 0, NULL, 1);

-- 3
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q03', 'QUIZ_QADAA_AL_HAGA', 'الاستجمار بالزجاج الأملس لا يُجزئ لأنه', 'الزجاج طاهر ومباح، لكنه أملس فلا يُزيل النجاسة، فلا يتحقق به الإنقاء.', 1, 3);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q03_A', 'QADAA_AL_HAGA_Q03', 'غير طاهر', 0, NULL, 0),
('QADAA_AL_HAGA_Q03_B', 'QADAA_AL_HAGA_Q03', 'غير مباح', 0, NULL, 1),
('QADAA_AL_HAGA_Q03_C', 'QADAA_AL_HAGA_Q03', 'غير مُنقٍ', 1, NULL, 2);

-- 4
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q04', 'QUIZ_QADAA_AL_HAGA', 'ليستر الإنسان عورته عن الجن يقول قبل دخول الخلاء', 'قال النبي ﷺ: «سَتْرُ ما بين أعين الجن وعورات بني آدم إذا دخل أحدهم الخلاء أن يقول: بسم الله».', 1, 4);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q04_A', 'QADAA_AL_HAGA_Q04', 'الله أكبر', 0, NULL, 0),
('QADAA_AL_HAGA_Q04_B', 'QADAA_AL_HAGA_Q04', 'الحمد لله', 0, NULL, 1),
('QADAA_AL_HAGA_Q04_C', 'QADAA_AL_HAGA_Q04', 'غفرانك', 0, NULL, 2),
('QADAA_AL_HAGA_Q04_D', 'QADAA_AL_HAGA_Q04', 'بسم الله', 1, NULL, 3);

-- 5
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q05', 'QUIZ_QADAA_AL_HAGA', 'عند الخروج من الخلاء نقول', 'كان النبي ﷺ إذا خرج من الخلاء قال: «غُفرانك».', 1, 5);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q05_A', 'QADAA_AL_HAGA_Q05', 'الله أكبر', 0, NULL, 0),
('QADAA_AL_HAGA_Q05_B', 'QADAA_AL_HAGA_Q05', 'الحمد لله', 0, NULL, 1),
('QADAA_AL_HAGA_Q05_C', 'QADAA_AL_HAGA_Q05', 'غفرانك', 1, NULL, 2),
('QADAA_AL_HAGA_Q05_D', 'QADAA_AL_HAGA_Q05', 'بسم الله', 0, NULL, 3);

-- 6
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q06', 'QUIZ_QADAA_AL_HAGA', 'من آداب دخول الخلاء', NULL, 1, 6);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q06_A', 'QADAA_AL_HAGA_Q06', 'تقديم اليسرى عند الدخول', 0, NULL, 0),
('QADAA_AL_HAGA_Q06_B', 'QADAA_AL_HAGA_Q06', 'تقديم اليمنى عند الخروج', 0, NULL, 1),
('QADAA_AL_HAGA_Q06_C', 'QADAA_AL_HAGA_Q06', 'قول (اللهم إني أعوذ بك من الخبث والخبائث) عند الدخول', 0, NULL, 2),
('QADAA_AL_HAGA_Q06_D', 'QADAA_AL_HAGA_Q06', 'جميع ما سبق', 1, NULL, 3);

-- 7
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q07', 'QUIZ_QADAA_AL_HAGA', 'يحرم البول والغائط في الطريق والحدائق العامة', 'لأنه يؤذي الناس؛ قال النبي ﷺ: «اتقوا اللاعِنَين»، قالوا: وما اللاعنان؟ قال: «الذي يتخلّى في طريق الناس أو في ظلّهم».', 1, 7);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q07_A', 'QADAA_AL_HAGA_Q07', 'صح', 1, NULL, 0),
('QADAA_AL_HAGA_Q07_B', 'QADAA_AL_HAGA_Q07', 'خطأ', 0, NULL, 1);

-- 8
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q08', 'QUIZ_QADAA_AL_HAGA', 'قضاء الحاجة وسط القبور مثل قضاء الحاجة وسط السوق', 'كلاهما قبيح ومنهي عنه: في المقابر احترامًا للموتى، وفي السوق لأنه يؤذي الناس وفيه كشف للعورة.', 1, 8);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q08_A', 'QADAA_AL_HAGA_Q08', 'صح', 1, NULL, 0),
('QADAA_AL_HAGA_Q08_B', 'QADAA_AL_HAGA_Q08', 'خطأ', 0, NULL, 1);

-- 9
INSERT INTO quiz_questions (id, quiz_id, text, comment, weight, sort_order) VALUES
('QADAA_AL_HAGA_Q09', 'QUIZ_QADAA_AL_HAGA', 'من السنة التسوّك عند', 'كان النبي ﷺ يتسوّك إذا قام من النوم، وإذا دخل بيته، وقال: «لولا أن أشقّ على أمتي لأمرتهم بالسواك عند كل صلاة».', 1, 9);
INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES
('QADAA_AL_HAGA_Q09_A', 'QADAA_AL_HAGA_Q09', 'الانتباه من النوم', 0, NULL, 0),
('QADAA_AL_HAGA_Q09_B', 'QADAA_AL_HAGA_Q09', 'دخول المنزل', 0, NULL, 1),
('QADAA_AL_HAGA_Q09_C', 'QADAA_AL_HAGA_Q09', 'الصلاة', 0, NULL, 2),
('QADAA_AL_HAGA_Q09_D', 'QADAA_AL_HAGA_Q09', 'جميع ما سبق', 1, NULL, 3);
