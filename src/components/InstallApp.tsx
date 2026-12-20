import { useState } from 'react'
import { usePwaInstall } from '../hooks/usePwaInstall'
import logo from '../assets/bunay-logo.png'
import '../styles/pwa.css'

export function InstallApp() {
  const { status, install } = usePwaInstall()
  const [showHelp, setShowHelp] = useState(false)
  const [busy, setBusy] = useState(false)
  const isApple = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  if (status === 'installed') return null

  async function onInstall() {
    if (status !== 'ready') { setShowHelp((value) => !value); return }
    setBusy(true)
    try { await install() } catch { setShowHelp(true) }
    finally { setBusy(false) }
  }

  return (
    <aside className="install-app" aria-labelledby="install-app-title">
      <div className="install-app__row">
        <img src={logo} alt="" width="52" height="52" />
        <div className="install-app__copy">
          <h2 id="install-app-title">بنيّ معك بلمسة واحدة</h2>
          <p>أضفه إلى شاشتك وافتحه بسهولة كل يوم.</p>
        </div>
        <button className="install-app__button" type="button" onClick={onInstall} disabled={busy}
          aria-expanded={showHelp} aria-controls="install-app-help">
          {busy ? 'لحظة…' : status === 'ready' ? 'ثبّت بنيّ' : showHelp ? 'حسنًا، فهمت' : 'أضف إلى شاشتك'}
        </button>
      </div>
      {showHelp && <div className="install-app__help" id="install-app-help">
        {isApple ? <ol>
          <li>افتح بنيّ في متصفح Safari.</li>
          <li>اضغط على «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».</li>
          <li>اضغط «إضافة»، وستجد أيقونة بنيّ على شاشتك.</li>
        </ol> : <p>من قائمة المتصفح، اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»، ثم أكّد الإضافة. إذا لم يظهر الخيار، جرّب فتح بنيّ في Chrome أو Edge.</p>}
      </div>}
    </aside>
  )
}
