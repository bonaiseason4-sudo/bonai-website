import type { ReactNode } from 'react'
import { Link, Navigate, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import type { User } from '../../types/auth'
import type { AccountabilityCapabilities } from '../../types/accountability'
import '../../styles/accountability.css'

export function AccountabilityAccess({ children }: { children: (user: User) => ReactNode }) {
  const { user, loading, available } = useAuth(), location = useLocation()
  if (loading) return <section className="ac-page shell"><p role="status">جارٍ تحميل حسابك…</p></section>
  if (!available) return <section className="ac-page shell"><h1>يومي في بنيّ</h1><p>المتابعة متاحة عند الاتصال بخدمة الموقع وتسجيل الدخول.</p></section>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return <>{children(user)}</>
}
export function AccountabilityNav({ capabilities }: { capabilities?: AccountabilityCapabilities }) {
  return <nav className="ac-nav" aria-label="المحاسبة">
    <NavLink to="/accountability" end>يومي</NavLink><NavLink to="/accountability/recovery">الاستدراك</NavLink><NavLink to="/accountability/requests">طلباتي</NavLink>
    {capabilities?.catalog_edit && <NavLink to="/admin/accountability/catalog">إدارة الأوراد</NavLink>}
    {(capabilities?.mentor || capabilities?.program_manager) && <NavLink to="/admin/accountability/excuses">متابعة الأعذار</NavLink>}
    {capabilities?.program_manager && <NavLink to="/admin/accountability/program">إدارة البرنامج</NavLink>}
  </nav>
}
export function AccountabilityErrorView({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return <div className="ac-alert" role="alert"><p>{error}</p>{onRetry && <button type="button" onClick={onRetry}>أعد المحاولة</button>}</div>
}
export function AccountabilitySessionHelp({ onResume }: { onResume: () => void }) {
  return <div className="ac-alert"><Link to="/login" target="_blank" rel="noopener noreferrer">افتح تسجيل الدخول في تبويب جديد</Link><button type="button" onClick={onResume}>تحقق من جلستي</button></div>
}
