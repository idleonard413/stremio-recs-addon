import 'dotenv/config'
import sdk from 'stremio-addon-sdk'
const { addonBuilder, serveHTTP } = sdk
import { getRecentHistory } from './stremioHistory.js'
import { buildRecommendations } from './tmdb.js'

const PORT = parseInt(process.env.PORT || '7769', 10)

const manifest = {
  id: 'com.example.stremio.recs',
  version: '1.0.0',
  name: 'Personal Recs (TMDB based)',
  description: 'Personalized recommendation catalogs powered by your Stremio history',
  resources: ['catalog'],
  types: ['movie', 'series'],
  catalogs: [
    {
      id: 'recs-movie',
      type: 'movie',
      name: 'Recommended Movies',
      extra: [{ name: 'search' }]
    },
    {
      id: 'recs-series',
      type: 'series',
      name: 'Recommended Series',
      extra: [{ name: 'search' }]
    }
  ],
  idPrefixes: ['tt', 'tmdb', 'tvdb'],
  behaviorHints: {
    configurable: true,
    configurationRequired: true
  },
  config: [
    { key: 'authKey', title: 'Stremio authKey', type: 'text', required: true },
    { key: 'region', title: 'TMDB Region (optional, e.g. US, GB, DE)', type: 'text' }
  ]
}

const builder = new addonBuilder(manifest)

builder.defineCatalogHandler(async (args) => {
  const { type, extra, config } = args

  if (!config || !config.authKey) {
    return Promise.reject(new Error('Addon not configured: missing authKey'))
  }

  const history = await getRecentHistory({ authKey: config.authKey, type })
  const { metas } = await buildRecommendations({
    seeds: history,
    contentType: type,
    search: (extra && extra.search) || '',
    region: config.region || undefined
  })

  return {
    metas,
    cacheMaxAge: parseInt(process.env.CACHE_MAX_AGE || '1800', 10),
    staleRevalidate: parseInt(process.env.STALE_REVALIDATE || '1800', 10)
  }
})

serveHTTP(builder.getInterface(), { port: PORT })
console.log(`\n> Recs add-on up on http://127.0.0.1:${PORT}/manifest.json`)
