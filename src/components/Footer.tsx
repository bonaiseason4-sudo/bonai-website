import { Link } from 'react-router-dom'
import logo from '../assets/bunay-logo.png'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <Link className="footer-brand" to="/" aria-label="بنيّ — العودة إلى الرئيسية"><img src={logo} alt="" /><span><strong>بنيّ</strong><span aria-hidden="true"> · </span>نتعلّم ديننا بمحبة</span></Link>
        <small>بالتعاون مع جمعية الترتيل</small>
      </div>
    </footer>
  )
}
