/** English strings for API list prices and cost. Keys start with 'pricing.'. */
export const pricingEn = {
  // Shared
  'pricing.listPrice': 'API list price',
  'pricing.kiroCost': 'Kiro cost',
  'pricing.saved': 'Saved',
  'pricing.costTitle': 'What the same tokens cost at the model vendor’s API list price',

  // Analytics: cost strip
  'pricing.listHint': '{n} per request',
  'pricing.kiroHint': '{credits} credits × {price}',
  'pricing.savedHint': '{pct} of list price',
  'pricing.overHint': '{pct} more than list price',
  'pricing.source': 'List prices from models.dev, updated {ago}',
  'pricing.notLoaded': 'List prices have not loaded yet; they are fetched from models.dev at start and once a day.',
  'pricing.off': 'List prices are turned off (KIRO_PRICING=off).',
  'pricing.note':
    'List price is what the same tokens would cost on the model vendor’s own API. Cache reads and writes are priced only when Kiro reports them; models without a list price count as $0. Kiro cost is credits × the credit price set in Settings.',
  'pricing.creditPriceLink': 'Credit price',

  // Analytics: chart and breakdown
  'pricing.chart': 'Cost',
  'pricing.chartHint': 'API list price and Kiro cost {per}',
  'pricing.col': 'List price',

  // Models catalog
  'pricing.colPrice': 'List price',
  'pricing.perM': 'in / out per 1M tokens',
  'pricing.inOut': 'Input {in} · output {out} per 1M tokens',
  'pricing.cacheRead': 'Cache read {v}',
  'pricing.cacheWrite': 'Cache write {v}',
  'pricing.tier': 'Above {n} tokens: {in} / {out}',
  'pricing.from': 'models.dev: {id}',
  'pricing.none': 'No list price on models.dev',
  'pricing.catalogSource': 'List prices: models.dev, updated {ago}',

  // Settings
  'pricing.creditPrice': 'Credit price (USD)',
  'pricing.creditPriceHint': 'What one Kiro credit costs you. Kiro’s plans include credits at $0.02 each; overage is billed separately.',
  'pricing.creditPriceInvalid': 'Enter a price between 0 and 100',

  // Key-holder usage page
  'pricing.usageTotal': 'API list price of these 14 days: {v}',

  // Prompt cache (what Kiro's cache actually saved, per model)
  'pricing.cache.title': 'Prompt cache',
  'pricing.cache.subtitle': 'What Kiro’s prompt cache saved, measured from the credits each request reports',
  'pricing.cache.savings': 'Credits saved',
  'pricing.cache.savingsHint': 'of {full} without a cache',
  'pricing.cache.share': 'Cheaper when cached',
  'pricing.cache.shareHint': 'a cold request costs {cold}',
  'pricing.cache.hits': 'Cache hits',
  'pricing.cache.hitsHint': '{pct} of {n} requests',
  'pricing.cache.row.cold': 'cold {v}',
  'pricing.cache.row.cached': 'cached {v}',
  'pricing.cache.row.requests': '{n} requests',
  'pricing.cache.empty':
    'Not enough requests yet. A model appears here once it has 20 successful requests in this range.',
  'pricing.cache.note':
    'Kiro caches prompt prefixes on its servers. A request whose prompt is served from cache is billed at a fraction of the price, so the cheapest requests of a model are the cached ones. Each model is compared with itself. This is a lower bound: a request’s credits also cover its output, which is never cached.',
  'pricing.cache.noteTokens':
    'The cache tokens shown elsewhere on this page are a prediction of what a client’s cache markers would hit. These figures are what Kiro actually charged.',
} as const
