import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { JSDOM } from 'jsdom'
import createDOMPurify from 'dompurify'
import { prepareTextbookHtml } from '../src/components/textbook/prepareTextbookHtml.js'

// target keeps the new tab that external links get in prepareTextbookHtml
const PURIFY_CONFIG = { USE_PROFILES: { html: true, mathMl: true }, ADD_ATTR: ['target'] }

const squash = (text) => text.replace(/\s+/g, ' ').trim()

function inferKind(slug) {
  if (/^Chx\d+$/i.test(slug)) return 'preface'
  if (/^Ptx\d+$/i.test(slug)) return 'backmatter'
  if (/^Pt\d+$/i.test(slug)) return 'part'
  if (/^A\d+[a-z]?$/i.test(slug)) return 'appendix'
  return 'chapter'
}

// jsdom never frees parsed documents so every page gets its own short lived worker
if (!isMainThread) {
  const { buildDir, task } = workerData
  const { window } = new JSDOM('')
  globalThis.DOMParser = window.DOMParser
  const readPage = (file) => fs.readFileSync(path.join(buildDir, file), 'utf8')
  const parseHtml = (html) => new window.DOMParser().parseFromString(html, 'text/html')

  if (task.type === 'toc') {
    const entries = []
    const add = (li, partSlug) => {
      const file = li.getAttribute('data-path')
      const slug = file.replace(/\.html$/, '')
      const kind = inferKind(slug)
      entries.push({ slug, file, kind, partSlug: kind === 'part' || kind === 'backmatter' ? slug : partSlug })
      return slug
    }
    const toc = parseHtml(readPage('index.html')).querySelector('.book-summary ul.summary')
    for (const li of toc.querySelectorAll(':scope > li.ltx_tocentry')) {
      const slug = add(li, null)
      if (!['part', 'backmatter'].includes(inferKind(slug))) continue
      // the index only lists parts so each part page supplies its own chapters
      const own = parseHtml(readPage(`${slug}.html`)).querySelector('.book-summary li.ltx_ref_self')
      for (const child of own.querySelectorAll(':scope > ol > li.ltx_tocentry')) add(child, slug)
    }
    parentPort.postMessage(entries)
  } else {
    const raw = readPage(task.file)
    parentPort.postMessage({
      html: createDOMPurify(window).sanitize(prepareTextbookHtml(raw, task.slug), PURIFY_CONFIG),
      pageTitle: squash(raw.match(/<title>([^<]*)<\/title>/)[1].split('‣')[0]),
    })
  }
} else {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
  const manifestPath = path.join(root, 'src/components/textbook/textbookManifest.json')
  const buildDir = process.argv[2] && path.resolve(process.argv[2])
  if (!buildDir || !fs.existsSync(path.join(buildDir, 'index.html'))) {
    console.error('usage: node scripts/import-textbook.mjs <unzipped upstream bookml build>')
    process.exit(1)
  }

  const runWorker = (task) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { buildDir, task } })
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', (code) => { if (code) reject(new Error(`worker for ${task.file || task.type} exited with ${code}`)) })
  })
  const mapLimit = async (items, limit, fn) => {
    const results = new Array(items.length)
    let next = 0
    await Promise.all(Array.from({ length: limit }, async () => {
      while (next < items.length) {
        const i = next++
        results[i] = await fn(items[i])
      }
    }))
    return results
  }

  const indexHtml = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8')
  const [, rawDate, commit] = indexHtml.match(/Document created on .+?\s+\((\d{4}.\d{2}.\d{2})\s+([0-9a-f]{7,})\)/)
  const builtDate = rawDate.replace(/[^\d]/g, '-')
  const generator = indexHtml.match(/by LaTeXML \(version ([^)]+)\)/)[1]

  const previous = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const assetBase = previous.assetBase
  const outDir = path.join(root, 'public', assetBase)

  const tocEntries = await runWorker({ type: 'toc' })
  const pages = [...tocEntries, { slug: 'index', file: 'index.html' }]
  const fragments = await mapLimit(pages, 4, (page) => runWorker({ type: 'page', ...page }))

  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })
  pages.forEach((page, i) => fs.writeFileSync(path.join(outDir, page.file), fragments[i].html))

  const entries = tocEntries.map((entry, i) => ({ ...entry, pageTitle: fragments[i].pageTitle }))

  // copy only the files the fragments and stylesheets point at
  const assets = new Set(previous.stylesheets.map((href) => href.slice(assetBase.length + 1)))
  for (const { html } of fragments) {
    for (const [, ref] of html.matchAll(new RegExp(`src="${assetBase}/([^"]+)"`, 'g'))) assets.add(ref)
  }
  for (const asset of assets) {
    fs.mkdirSync(path.dirname(path.join(outDir, asset)), { recursive: true })
    fs.copyFileSync(path.join(buildDir, asset), path.join(outDir, asset))
  }

  const manifest = {
    bookTitle: squash(indexHtml.match(/<title>([^<]*)<\/title>/)[1]),
    defaultSlug: previous.defaultSlug,
    assetBase,
    stylesheets: previous.stylesheets,
    entries,
  }
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

  fs.writeFileSync(path.join(outDir, 'README.md'), `# textbook assets

generated by \`scripts/import-textbook.mjs\` so do not edit these files by hand

## source

- book forall x calgary by p d magnus tim button robert trueman and richard zach
- repository \`https://github.com/rzach/forallx-yyc\`
- commit \`${commit}\` built ${builtDate} with latexml ${generator} and bookml
- license creative commons attribution 4.0 \`https://creativecommons.org/licenses/by/4.0/\`

## changes from the upstream build

- each chapter keeps only its main content with the gitbook navigation and scripts removed
- links point at app routes under \`/textbook\` and assets under \`${assetBase}\`
- variation selectors after script letters are dropped
- operators that stand alone in a formula get zero side spacing
- the html is sanitized with dompurify at import time so the reader inserts it as is

## updating

download \`https://forallx.openlogicproject.org/SCORM.forallxyyc.zip\` unzip it and run

\`\`\`
node scripts/import-textbook.mjs path/to/unzipped/build
\`\`\`
`)

  execFileSync(process.execPath, [path.join(root, 'scripts/generate-textbook-inventory.mjs')], { stdio: 'inherit' })
  console.log(`imported ${entries.length} entries and ${assets.size} assets from ${commit} (${builtDate})`)
}
