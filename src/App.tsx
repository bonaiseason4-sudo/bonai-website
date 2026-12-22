import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ScrollToTop } from './components/ScrollToTop'
import { AuthProvider } from './context/AuthProvider'
import { CelebrationProvider } from './context/CelebrationProvider'
import { ProgressProvider } from './context/ProgressProvider'
import { ToastProvider } from './context/ToastProvider'
import { AchievementsPage } from './pages/AchievementsPage'
import { AuthPage } from './pages/AuthPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PlaylistPage } from './pages/PlaylistPage'
import { QuizPage } from './pages/QuizPage'
import { ProfilePage } from './pages/ProfilePage'

const GardenPage = lazy(() => import('./garden/GardenPage'))

export default function App() {
  return (
    <AuthProvider>
      <CelebrationProvider>
        <ProgressProvider>
          <ToastProvider>
            <BrowserRouter>
              <ScrollToTop />
              <Routes>
                <Route path="/garden" element={<Suspense fallback={<p>نفتح البستان…</p>}><GardenPage /></Suspense>} />
                <Route element={<Layout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/playlist/:id" element={<PlaylistPage />} />
                  <Route path="/playlist/:id/quiz/:videoId" element={<QuizPage />} />
                  <Route path="/login" element={<AuthPage mode="login" />} />
                  <Route path="/register" element={<AuthPage mode="register" />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/achievements" element={<AchievementsPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </ProgressProvider>
      </CelebrationProvider>
    </AuthProvider>
  )
}
