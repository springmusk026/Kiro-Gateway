import { overviewEn } from './en.overview'
import { accountsEn } from './en.accounts'
import { modelsEn } from './en.models'
import { playgroundEn } from './en.playground'
import { keysEn } from './en.keys'
import { logsEn } from './en.logs'
import { settingsEn } from './en.settings'
import { analyticsEn } from './en.analytics'
import { securityEn } from './en.security'
import { costEn } from './en.cost'
import { usageEn } from './en.usage'
import { routingEn } from './en.routing'
import { pricingEn } from './en.pricing'
import { publicEn } from './en.public'

/** English messages: the source of truth for all UI text. */
export const en = {
  ...overviewEn,
  ...accountsEn,
  ...modelsEn,
  ...playgroundEn,
  ...keysEn,
  ...logsEn,
  ...settingsEn,
  ...analyticsEn,
  ...securityEn,
  ...costEn,
  ...usageEn,
  ...routingEn,
  ...pricingEn,
  ...publicEn,

  'app.name': 'Kiro Gateway',
  'app.tagline': 'Admin console',

  'nav.collapse': 'Collapse sidebar',
  'nav.expand': 'Expand sidebar',
  'nav.workspace': 'Workspace',
  'nav.developers': 'Developers',
  'nav.system': 'System',
  'nav.overview': 'Overview',
  'nav.accounts': 'Accounts',
  'nav.models': 'Models',
  'nav.playground': 'Playground',
  'nav.keys': 'API & Keys',
  'nav.logs': 'Request logs',
  'nav.settings': 'Settings',
  'page.overview': 'Health, traffic and what your gateway is doing right now',
  'page.accounts': 'Kiro accounts in the routing pool',
  'page.models': 'Which models clients can use, the names they call them by, and how they think',
  'page.playground': 'Talk to any model through the gateway',
  'page.keys': 'Endpoints, client setup and API keys',
  'page.logs': 'Every request the gateway handled recently',
  'page.settings': 'Routing, security and gateway behaviour',

  'common.save': 'Save',
  'common.saving': 'Saving…',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.close': 'Close',
  'common.copy': 'Copy',
  'common.copyFailed': 'Could not copy. Select the text and copy it yourself.',
  'common.copied': 'Copied to clipboard',
  'common.refresh': 'Refresh',
  'common.retry': 'Retry',
  'common.search': 'Search…',
  'common.loading': 'Loading…',
  'common.enabled': 'Enabled',
  'common.disabled': 'Disabled',
  'common.enable': 'Enable',
  'common.disable': 'Disable',
  'common.all': 'All',
  'common.none': 'None',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.error': 'Something went wrong',
  'common.logout': 'Sign out',
  'common.theme': 'Theme',
  'common.themeLight': 'Light',
  'common.themeDark': 'Dark',
  'common.themeSystem': 'System',
  'common.language': 'Language',
  'common.optional': 'optional',
  'common.never': 'Never',
  'common.actions': 'Actions',
  'common.back': 'Back',
  'pager.range': '{from}–{to} of {total}',
  'pager.rangeOpen': '{from}–{to}',
  'pager.none': 'No rows',
  'pager.perPage': 'Rows per page',
  'pager.page': 'Page {n}',
  'pager.pageOf': '{n} / {total}',
  'pager.nav': 'Pagination',
  'pager.first': 'First page',
  'pager.prev': 'Previous page',
  'pager.next': 'Next page',
  'pager.last': 'Last page',
  'common.done': 'Done',

  'cmd.placeholder': 'Jump to a page or run an action…',
  'cmd.pages': 'Pages',
  'cmd.actions': 'Actions',
  'cmd.empty': 'No results',
  'cmd.toggleTheme': 'Toggle dark mode',
  'cmd.hint': 'Search',

  'status.healthy': 'Gateway online',
  'status.degraded': 'No available accounts',
  'status.offline': 'Gateway unreachable',
  'status.accounts': '{available} of {total} accounts available',

  'login.title': 'Welcome back',
  'login.subtitle': 'Sign in to manage your gateway',
  'login.password': 'Admin password',
  'login.placeholder': 'Enter your admin password',
  'login.remember': 'Keep me signed in on this device',
  'login.submit': 'Sign in',
  'login.wrong': 'That password is not correct',
  'login.locked': 'Too many attempts. Try again in a few minutes.',
  'login.unreachable': 'Cannot reach the gateway',
  'login.hint': 'On first start the password is printed in the server log. Set ADMIN_PASSWORD to choose your own.',
  'login.heroTitle': 'Every Kiro account, one fast gateway',
  'login.heroText': 'Serve Claude through OpenAI- and Anthropic-compatible APIs with pooled accounts, careful retries and live insight.',
  'login.f1': 'Health-aware routing across accounts',
  'login.f2': 'Gentle on upstream: budgets, backoff and pacing',
  'login.f3': 'Works with Claude Code, Codex and any OpenAI client',
} as const

export type MessageKey = keyof typeof en
