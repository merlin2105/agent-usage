import { assert, test } from 'orca/testing'
import { level, parseUsage, tightest } from './usage'

const window = (usedPercent: number, windowMinutes: number) => ({ usedPercent, windowMinutes, resetsAt: 1000 })
const answer = {
  result: {
    rateLimits: {
      cursor: { status: 'error', error: 'x', session: null, usageMetadata: { signedOutAt: 1 } },
      claude: { status: 'ok', planType: 'pro', session: window(28, 300), weekly: window(12, 10080) },
      kimi: { status: 'unavailable', error: 'Not signed in' },
      antigravity: {
        status: 'ok',
        weekly: window(0, 10080),
        buckets: [{ name: 'Gemini Models', ...window(0, 10080) }]
      },
      deepseek: { status: 'ok', prepaidBalance: { entries: [{ currencyCode: 'USD', total: 2.98 }] } },
      grokAuthConfigured: true
    }
  }
}

test('shows agents that are set up, signed-out ones last', () => {
  const agents = parseUsage(answer)
  assert.deepEqual(agents.map((a) => a.id), ['claude', 'antigravity', 'deepseek', 'cursor'])
  assert.deepEqual(agents[0].windows.map((w) => `${w.period} ${w.percent}`), ['5h 28', 'week 12'])
  assert.deepEqual(agents[1].windows.map((w) => `${w.scope} ${w.period}`), ['Gemini week'])
  assert.deepEqual(agents[2].balances, [{ currency: 'USD', total: 2.98 }])
  assert.equal(agents[3].state, 'signed-out')
})

test('finds the tightest limit and the warning levels', () => {
  assert.equal(tightest(parseUsage(answer))?.window.percent, 28)
  assert.equal(tightest([]), null)
  assert.deepEqual([69, 70, 90].map(level), ['ok', 'warn', 'hot'])
})

test('rejects an unusable answer', () => {
  assert.throws(() => parseUsage({ ok: false }))
})
