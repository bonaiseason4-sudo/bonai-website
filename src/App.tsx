import { createBrowserRouter, createRoutesFromElements, Route, RouterProvider } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AuthProvider } from './context/AuthProvider'
import { CelebrationProvider } from './context/CelebrationProvider'
import { ProgressProvider } from './context/ProgressProvider'
import { ToastProvider } from './context/ToastProvider'
import { AchievementsPage } from './pages/AchievementsPage'
import { AuthPage } from './pages/AuthPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PlaylistPage } from './pages/PlaylistPage'
import { ProfilePage } from './pages/ProfilePage'
import { AccountabilityPage } from './pages/AccountabilityPage'
import { AccountabilityRecoveryPage } from './pages/AccountabilityRecoveryPage'
import { AccountabilityRequestsPage } from './pages/AccountabilityRequestsPage'
import { AccountabilityCatalogPage } from './pages/admin/AccountabilityCatalogPage'
import { AccountabilityExcusesPage } from './pages/admin/AccountabilityExcusesPage'
import { AccountabilityProgramPage } from './pages/admin/AccountabilityProgramPage'

const router = createBrowserRouter(createRoutesFromElements(
  <Route element={<Layout />}>
    <Route path="/" element={<HomePage />} />
    <Route path="/playlist/:id" element={<PlaylistPage />} />
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route path="/profile" element={<ProfilePage />} />
    <Route path="/achievements" element={<AchievementsPage />} />
    <Route path="/accountability" element={<AccountabilityPage />} />
    <Route path="/accountability/recovery" element={<AccountabilityRecoveryPage />} />
    <Route path="/accountability/requests" element={<AccountabilityRequestsPage />} />
    <Route path="/admin/accountability/catalog" element={<AccountabilityCatalogPage />} />
    <Route path="/admin/accountability/excuses" element={<AccountabilityExcusesPage />} />
    <Route path="/admin/accountability/program" element={<AccountabilityProgramPage />} />
    <Route path="*" element={<NotFoundPage />} />
  </Route>,
))

export default function App() {
  return (
    <AuthProvider>
      <CelebrationProvider>
        <ProgressProvider>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </ProgressProvider>
      </CelebrationProvider>
    </AuthProvider>
  )
}
