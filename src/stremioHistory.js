// Minimal adapter around stremio-api-client.
// In production, consider exchanging authKey for your own short-lived token.


import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import stremioApiPkg from 'stremio-api-client'

const { StremioAPIClient } = stremioApiPkg
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)


const SEEDS_LIMIT = parseInt(process.env.SEEDS_LIMIT || '12', 10)


export async function getRecentHistory({ authKey, type }) {
// Dev shortcut: load mocked history JSON if provided
if (process.env.MOCK_HISTORY_PATH) {
const p = path.isAbsolute(process.env.MOCK_HISTORY_PATH)
? process.env.MOCK_HISTORY_PATH
: path.join(__dirname, '..', process.env.MOCK_HISTORY_PATH)
const raw = JSON.parse(await fs.readFile(p, 'utf8'))
return normalizeLibrary(raw, type).slice(0, SEEDS_LIMIT)
}


const API = new StremioAPIClient({ authKey })


// The shape of the request can evolve; the API client exposes a generic `request()`.
// We try common collections used by Stremio Core: `library` (with progress) and fallback to `watched`.
const collectionsToTry = [
{ method: 'datastoreGet', params: { collection: 'library' } },
{ method: 'datastoreGet', params: { collection: 'watched' } }
]


let library = []
for (const { method, params } of collectionsToTry) {
try {
const res = await API.request(method, params)
if (res && Array.isArray(res.items || res)) {
library = res.items || res
break
}
} catch (e) {
// try next
}
}


return normalizeLibrary(library, type).slice(0, SEEDS_LIMIT)
}


function normalizeLibrary(library, type) {
// Accept a variety of shapes; pick id, imdbId, type and lastWatched-ish timestamp
const items = (library || []).map((it) => {
const imdb = it.imdbId || it.imdb_id || (it.id && String(it.id).startsWith('tt') ? it.id : null)
const t = it.type || it.videoType || it.metaType || (it.is_series ? 'series' : 'movie')
const lw = it.lastWatched || it.last_watched || it.lastTime || it.ts || it.updated || 0
const name = it.name || it.title || it.original_title || it.originalName
return { imdbId: imdb, type: t, lastWatched: Number(new Date(lw)) || 0, name }
})


return items
.filter((x) => x.type === type)
.sort((a, b) => b.lastWatched - a.lastWatched)
.filter((x) => x.imdbId) // seeds must have IMDb IDs for best matches
}
