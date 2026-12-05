import textbookManifest from './textbookManifest.json'

const COVER = { slug: 'index', file: 'index.html', pageTitle: 'Cover & contents', kind: 'cover' }

const aliasMap = {
  'chapter-1': 'Ch1',
  preface: 'Chx1',
  cover: 'index',
  index: 'index',
}

export function getTextbookManifest() {
  return textbookManifest
}

export function normalizeTextbookSlug(rawSlug) {
  if (rawSlug === undefined) {
    return textbookManifest.defaultSlug
  }
  if (typeof rawSlug !== 'string') return null

  const trimmed = rawSlug.trim()
  if (!trimmed) return null
  if (aliasMap[trimmed]) return aliasMap[trimmed]
  if (aliasMap[trimmed.toLowerCase()]) return aliasMap[trimmed.toLowerCase()]

  // Accept case variants of known slugs (Linux-safe canonical casing).
  const { entries } = textbookManifest
  const exact = entries.find((entry) => entry.slug === trimmed)
  if (exact) return exact.slug

  const ci = entries.find((entry) => entry.slug.toLowerCase() === trimmed.toLowerCase())
  if (ci) return ci.slug

  // Bare filenames accidentally including .html
  if (/\.html$/i.test(trimmed)) {
    return normalizeTextbookSlug(trimmed.replace(/\.html$/i, ''))
  }

  return null
}

export function getTextbookEntry(slug) {
  const normalized = normalizeTextbookSlug(slug)
  if (normalized === 'index') return COVER
  const { entries } = textbookManifest
  return entries.find((entry) => entry.slug === normalized) || null
}

export function listTextbookNavItems() {
  return [COVER, ...textbookManifest.entries].map((entry) => ({ ...entry, label: entry.pageTitle }))
}

/**
 * Hierarchical TOC for hub + in-reader nav: cover/preface, then Parts with chapters.
 */
export function buildTextbookTocTree() {
  const items = listTextbookNavItems()
  const tree = []
  let currentPart = null

  for (const item of items) {
    if (item.kind === 'part' || item.kind === 'backmatter') {
      currentPart = {
        ...item,
        children: [],
      }
      tree.push(currentPart)
      continue
    }

    if (
      (item.kind === 'chapter' || item.kind === 'appendix') &&
      currentPart &&
      item.partSlug === currentPart.slug
    ) {
      currentPart.children.push(item)
      continue
    }

    // cover, preface, or orphans — top-level
    currentPart = null
    tree.push({ ...item, children: [] })
  }

  return tree
}

export function resolveTextbookAssetUrl(slug) {
  const normalized = normalizeTextbookSlug(slug)
  if (!normalized) return null
  if (normalized === 'index') {
    return `${textbookManifest.assetBase}/index.html`
  }
  return `${textbookManifest.assetBase}/${normalized}.html`
}
