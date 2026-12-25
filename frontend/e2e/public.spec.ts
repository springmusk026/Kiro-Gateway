import { admin, expect, test } from './fixtures'

test.use({ signedIn: false })

const PAGES = [
  { path: '/welcome', heading: 'One address for all your AI tools', nav: 'Home' },
  { path: '/catalog', heading: 'Models you can use', nav: 'Models' },
  { path: '/setup', heading: 'Connect your client', nav: 'Setup' },
  { path: '/usage', heading: 'How much is left on your key?', nav: 'Key usage' },
]

test('a browser at the bare address gets the home page', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/admin\/welcome$/)
  await expect(page.getByRole('heading', { level: 1, name: PAGES[0].heading })).toBeVisible()
  await expect(page.getByText('Online', { exact: true })).toBeVisible()
})

test('the public pages open without a session and never call the admin API', async ({ page }) => {
  const adminCalls: string[] = []
  page.on('request', (r) => {
    // The session check of the shell is the one call that is made signed out.
    if (r.url().includes('/admin/api/') && !r.url().endsWith('/admin/api/session')) adminCalls.push(r.url())
  })
  await page.goto(admin('/welcome'))
  for (const p of PAGES) {
    await page.getByRole('navigation').getByRole('link', { name: p.nav, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(p.path + '$'))
    await expect(page.getByRole('heading', { level: 1, name: p.heading })).toBeVisible()
    await page.waitForLoadState('networkidle')
  }
  expect(adminCalls).toEqual([])
})

test('the catalog lists each model once and can be searched', async ({ page }) => {
  await page.goto(admin('/catalog'))
  const rows = page.getByRole('main').getByRole('listitem')
  await expect(rows.first()).toBeVisible()
  await expect(rows.filter({ hasText: '-thinking' })).toHaveCount(0)
  await page.getByLabel('Search models').fill('gpt-4o')
  await expect(rows).toHaveCount(1)
})

test('the setup guide fills in the key', async ({ page }) => {
  await page.goto(admin('/setup'))
  await page.locator('#cx-key').fill('sk-e2e-visitor')
  await expect(page.getByText('ANTHROPIC_AUTH_TOKEN="sk-e2e-visitor"')).toBeVisible()
})

test.describe('phone width (390×844)', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  for (const p of PAGES) {
    test(`no horizontal overflow on ${p.path}`, async ({ page }) => {
      await page.goto(admin(p.path))
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    })
  }
})
