import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

// ci fails once the entry script gzips past this, raise it only on purpose
const ENTRY_SCRIPT_GZIP_LIMIT = 880 * 1024

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist')
const entry = fs.readFileSync(path.join(dist, 'index.html'), 'utf8').match(/<script[^>]+src="\/(assets\/[^"]+\.js)"/)[1]
const size = zlib.gzipSync(fs.readFileSync(path.join(dist, entry)), { level: 9 }).length
console.log(`entry script gzip ${(size / 1024).toFixed(1)} KB of ${ENTRY_SCRIPT_GZIP_LIMIT / 1024} KB`)
if (size > ENTRY_SCRIPT_GZIP_LIMIT) process.exit(1)
