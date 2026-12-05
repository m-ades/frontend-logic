// static assets use a separate path from application routes
const ASSET_BASE = '/textbook-assets'
const CONTENT_SECTION = 'section.ltx_chapter, section.ltx_part, section.ltx_appendix, section.ltx_document, section.ltx_paragraph'

// maps chapter pages and in page anchors to app routes and leaves external urls as they are
export function rewriteHref(href, chapterSlug) {
  if (href.startsWith('#')) return `/textbook/${chapterSlug}${href}`
  const chapter = href.match(/^([A-Za-z0-9][A-Za-z0-9_-]*)\.html(#.*)?$/)
  return chapter ? `/textbook/${chapter[1]}${chapter[2] || ''}` : href
}

// zero the infix spacing native mathml gives a formula that is just one operator like the arrow in a rule name
function tightenLoneOperators(root) {
  for (const math of root.querySelectorAll('math')) {
    let node = math
    while (node.children.length === 1 && ['math', 'mrow', 'semantics'].includes(node.localName)) node = node.children[0]
    if (node.localName === 'mo') {
      node.setAttribute('lspace', '0')
      node.setAttribute('rspace', '0')
    }
  }
}

// runs at import time under jsdom so markup it does not expect throws instead of falling back
export function prepareTextbookHtml(fullHtml, chapterSlug) {
  // the math font maps the roundhand script letters directly so their variation selectors go
  const doc = new DOMParser().parseFromString(fullHtml.replace(/[︀︁]/g, ''), 'text/html')
  const root = doc.getElementById('bml-main-content')?.querySelector(CONTENT_SECTION)
  if (!root) throw new Error(`no chapter content in ${chapterSlug}`)

  root.querySelectorAll('a.navigation').forEach((node) => node.remove())
  root.querySelectorAll('[href]').forEach((el) => {
    const href = rewriteHref(el.getAttribute('href'), chapterSlug)
    el.setAttribute('href', href)
    if (/^(https?|mailto):/.test(href)) {
      el.setAttribute('target', '_blank')
      el.setAttribute('rel', 'noopener noreferrer')
    }
  })
  root.querySelectorAll('[src]').forEach((el) => el.setAttribute('src', `${ASSET_BASE}/${el.getAttribute('src')}`))
  tightenLoneOperators(root)
  return root.innerHTML
}
