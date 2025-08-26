// TMDB helper that: imdbId -> tmdbId -> similar[] -> imdbId -> metaPreview


const TMDB_API_KEY = process.env.TMDB_API_KEY
if (!TMDB_API_KEY) console.warn('[tmdb] Missing TMDB_API_KEY, the add-on will not return results.')


const SIMILARS_PER_SEED = parseInt(process.env.SIMILARS_PER_SEED || '6', 10)
const RECS_LIMIT = parseInt(process.env.RECS_LIMIT || '90', 10)


export async function buildRecommendations({ seeds, contentType, search = '', region }) {
if (!TMDB_API_KEY) return { metas: [] }
const metas = []
const seen = new Set() // imdb ids


const seedsToUse = seeds.slice(0, Math.max(1, parseInt(process.env.SEEDS_LIMIT || '12', 10)))


for (const seed of seedsToUse) {
try {
const find = await tmdb(`/find/${encodeURIComponent(seed.imdbId)}`, {
external_source: 'imdb_id'
})


const tmdbId = pickTmdbId(find, contentType)
if (!tmdbId) continue


const sim = await tmdb(`/${contentType === 'movie' ? 'movie' : 'tv'}/${tmdbId}/similar`, {
page: 1
})


const candidates = (sim.results || []).slice(0, SIMILARS_PER_SEED)


for (const c of candidates) {
const imdbId = await tmdbImdbIdFor(contentType, c.id)
if (!imdbId) continue
if (seen.has(imdbId)) continue
seen.add(imdbId)


const preview = toMetaPreview(contentType, c, imdbId, region)
metas.push(preview)
if (metas.length >= RECS_LIMIT) break
}
if (metas.length >= RECS_LIMIT) break
} catch (_) {
// skip this seed on error
}
}


let out = metas


// optional local search filter
if (search) {
const q = search.toLowerCase()
out = out.filter((m) => (m.name || '').toLowerCase().includes(q))
}


return { metas: out }
}


function toMetaPreview(type, tmdbObj, imdbId, region) {
const title = tmdbObj.title || tmdbObj.name || tmdbObj.original_title || tmdbObj.original_name
const year = (tmdbObj.release_date || tmdbObj.first_air_date || '').slice(0, 4)
const poster = tmdbObj.poster_path ? `https://image.tmdb.org/t/p/w500${tmdbObj.poster_path}` : undefined


return {
id: imdbId, // prefer IMDb for interoperability with other addons
type,
name: title,
poster,
posterShape: 'poster',
releaseInfo: year,
overview: tmdbObj.overview,
background: tmdbObj.backdrop_path ? `https://image.tmdb.org/t/p/w780${tmdbObj.backdrop_path}` : undefined,
// region isn’t required by Stremio metaPreview, but you can add custom fields if your flow needs them
_region: region || undefined
}
}