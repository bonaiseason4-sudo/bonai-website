import { Outlet } from 'react-router-dom'
import { CelebrationHost } from './CelebrationHost'
import { Header } from './Header'
import { Footer } from './Footer'
import { ConnectionNotice } from './ConnectionNotice'

export function Layout() {
  return <div className="app"><Header /><ConnectionNotice /><main><Outlet /></main><Footer /><CelebrationHost /></div>
}
