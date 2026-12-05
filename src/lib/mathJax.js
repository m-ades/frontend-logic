import mathJaxUrl from 'mathjax/es5/tex-mml-svg.js?url'
import mathJaxSafeUrl from 'mathjax/es5/ui/safe.js?url'

let readyPromise
let typesetQueue = Promise.resolve()

function isMathJaxReady() {
  return typeof window !== 'undefined'
    && window.MathJax?.__lpSafeConfigured === true
    && typeof window.MathJax.typesetPromise === 'function'
}

// owns the safe mathjax runtime and serializes typesetting
function ensureMathJax() {
  if (isMathJaxReady()) return Promise.resolve(window.MathJax)
  if (readyPromise) return readyPromise
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('MathJax requires a browser'))
  }
  if (window.MathJax?.__lpSafeConfigured && window.MathJax.startup?.promise) {
    readyPromise = window.MathJax.startup.promise.then(() => window.MathJax)
    return readyPromise
  }
  if (window.MathJax) {
    return Promise.reject(new Error('MathJax was configured outside the shared runtime'))
  }

  window.MathJax = {
    __lpSafeConfigured: true,
    loader: {
      load: ['ui/safe'],
      source: { 'ui/safe': mathJaxSafeUrl },
    },
    options: {
      enableMenu: false,
      safeOptions: {
        allow: { URLs: 'none' },
      },
    },
    tex: {
      autoload: { html: [] },
    },
    svg: {
      fontCache: 'local',
      merrorInheritFont: true,
    },
    startup: { typeset: false },
  }

  readyPromise = new Promise((resolve, reject) => {
    const preload = document.createElement('link')
    preload.rel = 'preload'
    preload.as = 'script'
    preload.href = mathJaxSafeUrl
    document.head.appendChild(preload)

    const script = document.createElement('script')
    script.id = 'hula-mathjax'
    script.src = mathJaxUrl
    script.async = true
    script.onload = () => window.MathJax.startup.promise.then(() => resolve(window.MathJax), reject)
    script.onerror = () => reject(new Error('MathJax failed to load'))
    document.head.appendChild(script)
  })

  return readyPromise
}

/*
disconnected elements and aborted requests are skipped before mutation
aborting releases retained math after active work finishes
failures reject the request without blocking later work
*/
export function typesetTex(element, tex, display = true, { signal } = {}) {
  typesetQueue = typesetQueue.catch(() => {}).then(async () => {
    if (signal?.aborted || !element.isConnected) return
    const mathJax = await ensureMathJax()
    if (signal?.aborted || !element.isConnected) return

    const clear = () => mathJax.typesetClear([element])
    clear()
    try {
      element.textContent = display ? `\\[${tex}\\]` : `\\(${tex}\\)`
      await mathJax.typesetPromise([element])
    } catch (error) {
      clear()
      throw error
    }

    if (signal?.aborted || !element.isConnected) clear()
    if (signal && !signal.aborted) {
      signal.addEventListener('abort', () => {
        typesetQueue = typesetQueue.catch(() => {}).then(clear)
      }, { once: true })
    }
  })
  return typesetQueue
}
