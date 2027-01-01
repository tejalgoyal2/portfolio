import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { fontsReady } from './life/fonts'
import { keepFresh } from './life/fresh'
import { keepPlace } from './life/place'
import { session } from './life/store'
import { loadRest } from './life/whole'

// Hold the type that's set first back until its faces have loaded, so nothing
// re-wraps or slides when they swap in for the stand-ins (it all sits under
// the loader sheet meanwhile). Never waits more than 2.5 s. The faces are
// declared once the first frame has painted (App calls startFonts).
const html = document.documentElement

html.classList.add('fonts-pending')
fontsReady(2500, ['400 1em Anton', '400 1em Newsreader', '900 1em "Fraunces Nameplate"', '700 1em "JetBrains Mono"']).finally(() =>
  html.classList.remove('fonts-pending'),
)

keepFresh()
keepPlace()

const start = (rest) =>
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App rest={rest} />
    </StrictMode>,
  )
// the front page first, and the rest as it comes (src/life/whole.js); all at once for
// somebody who's been here already this visit
const rest = loadRest()
if (session.get('press-loaded') === '1') rest.then(start, () => start())
else start()
rest.catch(() => {})
