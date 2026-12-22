// Bunay API: Express (MVC) running on Cloudflare Workers, backed by D1.
// POST /api/garden (Bearer, no-store): open | seed | water | buy | place | store. See docs/garden.md.
//
// GET /api/playlists                   Active playlists with lesson counts
// GET /api/playlists/:id               One active playlist
// GET /api/playlists/:id/videos        Active videos of an active playlist; quiz_id = the lesson's quiz when it is
//                                      shown and has questions, else null (admins: every quiz, plus quiz_active)
// GET /api/videos/:id/attachments      Active attachments of an active video
//
// POST  /api/auth/register  {username, name, password, phone?} -> {user, token}
//       username: English letters, numbers, _ (unique); name: Arabic letters (not unique)
// POST  /api/auth/login     {username, password}         -> {user, token}
// GET   /api/auth/me        (Bearer token)               -> {user}
// POST  /api/auth/logout    (Bearer token)
// GET   /api/profile        (Bearer token)               -> {profile}
// PATCH /api/profile        (Bearer token) {name?, phone?} -> {profile}, only the given fields change
// PUT   /api/profile/password (Bearer token) {password}  -> 204, logs out other devices
//
// Attendance and streak (Bearer token, never cached). Rules and the Progress shape are in lib/progress.ts:
// POST   /api/attendance  {video_id, kind: 'LIVE'|'RECORDED'} -> {attendance, progress, events, points_gained}
//        marking again switches the kind; errors: 404 NOT_FOUND (missing, hidden or quiz lesson), 400 INVALID_KIND,
//        400 NOT_STARTED (before attend_from), 400 LIVE_CLOSED (LIVE after attend_until),
//        409 LOCKED (an on-time mark whose window has ended can't be changed)
//        events end with {type: 'BADGE_EARNED', badge} for each badge this mark earned
// DELETE /api/attendance/:videoId                 -> {progress}; 404 NOT_FOUND when there is no mark, 409 LOCKED
// GET    /api/progress                            -> {progress, unseen_badges}  streak, multiplier, shields, points,
//        per-playlist counts; unseen_badges: earned badges not celebrated yet (including ones awarded by this request)
// GET    /api/playlists/:id/my-attendance         -> {attendances}  the user's marks on that playlist's lessons
//
// Badges (Bearer token, never cached). Rules are in lib/badges.ts, the badges themselves are rows in the badges table.
// A badge is awarded on POST /api/attendance, GET /api/progress and GET /api/badges, and is never taken back:
// GET  /api/badges       -> {badges, summary: {earned, total}}  sorted by sort_order, then id; a secret badge
//      not earned yet shows as "وسام سري" without progress; badges of hidden or deleted playlists only once earned
// POST /api/badges/seen  {badge_ids: string[]} -> 204  marks those earned badges as celebrated (unknown IDs are ignored);
//      400 INVALID_BODY unless badge_ids is a list of at most 50 strings
// Badge JSON: {id, title, description, icon, color, tier, is_secret, earned_at, seen, progress: {current, target} | null}
//
// Quizzes (Bearer token, never cached). One attempt per student per quiz. Question types: MCQ (one correct
// option) and COMPLETE (typed; graded against the accepted answers with lib/answerMatch.ts).
// A quiz sits on a lesson (a card in its attachments opens /playlist/:id/quiz/:videoId) or on an old-style quiz row
// (videos.is_quiz = 1); its score belongs to the playlist. Students see it only while quizzes.is_active = 1. Each question is worth
// `weight` marks; points = score × RULES.QUIZ_POINTS_PER_MARK, frozen at submit time.
// GET  /api/videos/:id/quiz  -> {quiz, attempt}  before submitting: quiz {id, video_id, playlist_id,
//      questions: [{id, type, text, weight, options: [{id, text}] ([] for COMPLETE)}]}, attempt null; after: questions also carry comment,
//      sort_order and options {id, text, comment, is_correct}, attempt {correct, total, score, max_score, points,
//      submitted_at, answers: {question_id: option_id or typed text}, grades: {question_id: {marks, max_marks, correct, edited}}}. 404 NOT_FOUND: no active quiz there, or no questions yet
// POST /api/quizzes/:id/submit  {answers: {question_id: option_id or typed text}} -> {attempt, quiz (full), progress, events, points_gained}
//      400 INVALID_BODY (bad shape, unknown question or option), 400 INCOMPLETE (a question unanswered), 400 ANSWER_TOO_LONG,
//      409 ALREADY_SUBMITTED; events are {type: 'BADGE_EARNED', badge}
//
// Admin only (Bearer token of a user with role 'admin'); reads include hidden lessons/attachments, not hidden playlists:
// GET  /api/admin/playlists | /api/admin/playlists/:id | /api/admin/playlists/:id/videos | /api/admin/videos/:id/attachments
// POST /api/admin/{playlists|videos|attachments}         create (the body carries the ID)
// PUT  /api/admin/{playlists|videos|attachments}/:id     replace; may change the ID
// DELETE /api/admin/{playlists|videos|attachments}/:id   delete, including children
// Videos carry attend_from and attend_until (ISO dates, both or neither; '' or null = outside the streak), 400 INVALID_WINDOW
// GET    /api/admin/videos/:id/quiz          -> {quiz}  full quiz (correct answers, comments, is_active) or null
// POST   /api/admin/videos/:id/quiz          -> 201 {quiz}  id QUIZ_<video id>, starts hidden; 409 QUIZ_EXISTS
// PATCH  /api/admin/quizzes/:id              {is_active?: boolean, intro?: string|null} -> {quiz}  show/hide, note above the questions
// DELETE /api/admin/quizzes/:id              deletes its questions and the students' attempts
// POST   /api/admin/quizzes/:id/questions    {text, comment?, weight? (0-100, default 1; 0 = not graded), sort_order?,
//        options: [{id?, text, comment?, is_correct}]} -> 201 {question}; 2-6 options, exactly one correct,
//        else 400 INVALID_QUESTION. type 'COMPLETE' (default 'MCQ'): options are 1-10 accepted answers, at most one ___ in text
// PUT    /api/admin/questions/:id            same body -> {question}; an option sent with its id is kept; the type never changes
// GET    /api/admin/quizzes/:id/attempts     -> {attempts: [{id, user: {name, username}, ...attempt}]}  newest first
// PATCH  /api/admin/attempts/:id/answers/:questionId {marks} -> {attempt}  0 to the answer's max_marks, else 400 INVALID_MARKS;
//        the attempt's score, correct count and points follow
// DELETE /api/admin/questions/:id            -> 204 (old attempts keep their score)

import { httpServerHandler } from 'cloudflare:node'
import { app } from './app'

const PORT = 3000

app.listen(PORT)

export default httpServerHandler({ port: PORT })
