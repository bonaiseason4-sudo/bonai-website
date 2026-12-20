-- Badge descriptions that no longer matched the rules:
-- points now also come from quizzes, and a streak is the flame count (an on-time recorded lesson or a shield
-- does not break it), not strictly lessons in a row.
UPDATE badges SET description = 'تجمع أول ١٠٠ نقطة من حضور الدروس وحل الاختبارات ⭐' WHERE id = 'POINTS_100';
UPDATE badges SET description = 'توصّل شعلتك لـ٤ وأنت بتحضر الدروس مباشر في وقتها، وشعلتك تكبر' WHERE id = 'STREAK_4';
UPDATE badges SET description = 'توصّل شعلتك لـ١٠ وأنت بتحضر الدروس مباشر في وقتها. شعلة منوّرة!' WHERE id = 'STREAK_10';
UPDATE badges SET description = 'توصّل شعلتك لـ٢٠ وأنت بتحضر الدروس مباشر في وقتها. بطل حقيقي! 👑' WHERE id = 'STREAK_20';
