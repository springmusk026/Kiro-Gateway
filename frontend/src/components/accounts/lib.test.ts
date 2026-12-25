import { describe, expect, it } from 'vitest'
import { calendarDay, fixFor, health, isAvailable, matchesStatus, needsAttention, poolTotals, sortAccounts, type PoolAccount } from './lib'

const account = (o: Partial<PoolAccount> = {}) =>
  ({
    id: 'a',
    enabled: true,
    hasToken: true,
    banStatus: 'ACTIVE',
    expiresAt: 0,
    overageStatus: 'DISABLED',
    overageCapability: 'OVERAGE_CAPABLE',
    usageCurrent: 0,
    usageLimit: 1000,
    usagePercent: 0,
    nextResetDate: '',
    trialStatus: '',
    trialUsageCurrent: 0,
    trialUsageLimit: 0,
    trialUsagePercent: 0,
    trialExpiresAt: 0,
    ...o,
  }) as PoolAccount

describe('account health', () => {
  it('flags an account from 95% of its limit while it still serves', () => {
    const a = account({ usagePercent: 0.96 })
    expect(health(a)).toBe('nearLimit')
    expect(isAvailable(a)).toBe(true)
    expect(matchesStatus(a, 'attention')).toBe(true)
    expect(health(account({ usagePercent: 0.94 }))).toBe('healthy')
  })

  it('does not flag it when overages or trial credits carry it on', () => {
    expect(health(account({ usagePercent: 0.96, overageStatus: 'ENABLED' }))).toBe('healthy')
    expect(health(account({ usagePercent: 0.96, trialStatus: 'ACTIVE', trialUsageLimit: 500 }))).toBe('healthy')
  })

  it('treats an account past its limit as serving once overages are allowed', () => {
    expect(isAvailable(account({ usagePercent: 1.1 }))).toBe(false)
    for (const a of [account({ usagePercent: 1.1, overageStatus: 'ENABLED' }), account({ usagePercent: 1.1, keepOverLimit: true })]) {
      expect(health(a)).toBe('overages')
      expect(isAvailable(a)).toBe(true)
      expect(needsAttention(a)).toBe(false)
      expect(fixFor(a)).toBeNull()
    }
  })

  it('counts and sorts a failed refresh as a problem', () => {
    const failed = account({ id: 'b', refreshError: 'invalid_grant' })
    expect(matchesStatus(failed, 'attention')).toBe(true)
    expect(isAvailable(failed)).toBe(true)
    expect(sortAccounts([account(), failed], 'health')[0].id).toBe('b')
    expect(health(account({ refreshError: 'x', enabled: false }))).toBe('disabled')
  })

  it('offers the action that solves the state', () => {
    expect(fixFor(account({ banStatus: 'SUSPENDED' }))).toBe('reenable')
    expect(fixFor(account({ hasToken: false }))).toBe('refresh')
    expect(fixFor(account({ usagePercent: 1 }))).toBe('overages')
    expect(fixFor(account({ refreshError: 'invalid_grant' }))).toBe('refresh')
    expect(fixFor(account({ usagePercent: 1, overageCapability: 'OVERAGE_INCAPABLE' }))).toBeNull()
    expect(fixFor(account())).toBeNull()
  })
})

describe('poolTotals', () => {
  it('sums the accounts in the pool and running trials, with the earliest reset', () => {
    const p = poolTotals([
      account({ usageCurrent: 400, nextResetDate: '2027-02-01' }),
      account({ usageCurrent: 1200, nextResetDate: '2027-01-01' }),
      account({ usageLimit: 0, trialStatus: 'ACTIVE', trialUsageLimit: 500, trialUsageCurrent: 100 }),
      account({ enabled: false, usageCurrent: 900 }),
      account({ banStatus: 'SUSPENDED' }),
      account({ usageLimit: 0 }),
    ])
    expect(p).toEqual({ withLimit: 3, used: 1700, limit: 2500, remaining: 1000, ratio: 0.68, nextResetDay: '2027-01-01' })
  })
})

describe('calendarDay', () => {
  it('formats a plain date without shifting it, and passes other text through', () => {
    expect(calendarDay('2027-01-01', 'en-US')).toBe('Jan 1, 2027')
    expect(calendarDay('soon', 'en-US')).toBe('soon')
  })
})
