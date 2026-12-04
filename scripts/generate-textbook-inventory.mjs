import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { stripNumberPrefix } from '../src/components/textbook/textbookTitles.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const manifestPath = path.join(root, 'src/components/textbook/textbookManifest.json')
const outPath = path.join(root, 'src/components/textbook/textbookInventory.json')

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
const publicDir = path.join(root, 'public', manifest.assetBase)
const bySlug = Object.fromEntries(manifest.entries.map((e) => [e.slug, e]))

const files = fs.readdirSync(publicDir).filter((f) => f.endsWith('.html')).sort()
const inventory = {
  assetBase: manifest.assetBase,
  files: files.map((file) => {
    const slug = file.replace(/\.html$/, '')
    const entry = bySlug[slug]
    return {
      slug,
      file,
      kind: entry ? entry.kind : 'cover',
      displayTitle: stripNumberPrefix(entry ? entry.pageTitle : 'Cover & contents'),
    }
  }),
}

fs.writeFileSync(outPath, `${JSON.stringify(inventory, null, 2)}\n`)
console.log(`Wrote ${outPath} (${inventory.files.length} files)`)
