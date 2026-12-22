// Standalone guest build for piloting on a phone before deploying D1.
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom'
import { AuthProvider } from '../src/context/AuthProvider'
import GardenPage from '../src/garden/GardenPage'

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/garden']}>
    <AuthProvider>
      <Routes>
        <Route path="/garden" element={<GardenPage />} />
        <Route path="/" element={<main className="bg-root bg-page"><section className="bg-shell" style={{display: 'block', padding: '32px 18px'}}>
          <h1>بستاني من بُنَيّ</h1>
          <p>هذه تجربة على جهازك. لا تتصل بحسابك على المنصّة.</p>
          <p>اختر بذرة، وجرّب موقفًا. كل فكرة تتعلّمها تُنبت زهرة.</p>
          <Link style={{display: 'inline-block', padding: 14, textDecoration: 'underline'}} to="/garden">العودة إلى البستان</Link>
        </section></main>} />
      </Routes>
    </AuthProvider>
  </MemoryRouter>,
)
