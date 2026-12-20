import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// Opening a page (a link or a redirect) shows it from its top, or at its #section when the link names one.
// Back and forward are left to the browser, which puts the reader back where they were; a #section is still
// looked for then, since a page loaded fresh (like the header's «السلاسل» link) has no content yet when the
// browser tries.
export function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()

  useLayoutEffect(() => {
    if (!hash) {
      if (navigationType === 'POP') return
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      return
    }
    // While the page loads its data it may be too short to reach the section, or the section may not exist yet:
    // keep trying for a few seconds until the section sits at the top.
    let tries = 0
    let timer = 0
    const find = () => {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (target) {
        target.scrollIntoView({ behavior: 'instant', block: 'start' })
        const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
        if (Math.abs(target.getBoundingClientRect().top - margin) <= 4) return
      }
      if (++tries < 30) timer = window.setTimeout(find, 100)
    }
    find()
    return () => window.clearTimeout(timer)
  }, [pathname, hash, navigationType])

  return null
}
