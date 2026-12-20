import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { QuizPlayer } from '../components/quiz/QuizPlayer'
import { StatePanel } from '../components/StatePanel'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../hooks/useAuth'
import { getPlaylist, getPlaylistVideos } from '../services/contentService'

// One page for every lesson quiz: /playlist/:id/quiz/:videoId. The questions come from the API.
export function QuizPage() {
  const { id = '', videoId = '' } = useParams()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  // Coming from the lesson's attachments (low on the page): start at the top.
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [videoId])
  const { data, loading, error } = useAsync(
    () => Promise.all([getPlaylist(id, isAdmin), getPlaylistVideos(id, isAdmin)]),
    [id, isAdmin],
  )
  const [playlist, videos] = data ?? [null, null]
  const lesson = videos?.find((video) => video.id === videoId) ?? null
  const playlistLink = `/playlist/${encodeURIComponent(id)}`
  const lessonLink = `${playlistLink}?lesson=${encodeURIComponent(videoId)}`

  if (loading) return <section className="section shell"><div className="playlist-page-skeleton"><div className="skeleton skeleton-line wide" /><div className="skeleton skeleton-video" /></div></section>
  if (error) return <section className="section shell"><StatePanel icon="!" title="تعذّر تحميل الاختبار"><p>تأكد من اتصالك بالإنترنت ثم حاول مرة أخرى.</p></StatePanel></section>
  if (!playlist || !lesson) return <section className="section shell"><StatePanel icon="؟" title="الاختبار غير موجود"><p>قد يكون الدرس غير متاح أو تم إيقافه.</p><Link className="text-link" to={playlist ? playlistLink : '/'}>{playlist ? 'العودة للسلسلة' : 'العودة للرئيسية'}</Link></StatePanel></section>

  const unavailable = <StatePanel icon="📝" title="الاختبار مش متاح دلوقتي"><p>قريبًا إن شاء الله ✨</p></StatePanel>

  return (
    <section className="section shell quiz-page">
      <div className="breadcrumb"><Link to="/">الرئيسية</Link><span>/</span><Link to={playlistLink}>{playlist.title}</Link><span>/</span><Link to={lessonLink}>{lesson.title}</Link><span>/</span><span>الاختبار</span></div>
      <section className="quiz-stage">
        <span className="quiz-stage__eyebrow">اختبار الدرس</span>
        <h2>{lesson.title}</h2>
        <p>اختبر ما تعلمته في الدرس، وارجع للدرس متى احتجت إلى مراجعة أي جزء.</p>
        <QuizPlayer videoId={lesson.id} lessonParam={false} empty={unavailable} />
        <Link className="ghost-button quiz-page__back" to={lessonLink}>→ ارجع للدرس</Link>
      </section>
    </section>
  )
}
