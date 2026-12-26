import type { AgentUsage, Period, UsageWindow } from './protocol'

type Json = Record<string, unknown>

/** Same order as Orca's own usage menu. */
const NAMES: Record<string, string> = {
  claude: 'Claude',
  grok: 'Grok',
  codex: 'Codex',
  antigravity: 'Antigravity',
  gemini: 'Gemini',
  deepseek: 'DeepSeek',
  cursor: 'Cursor',
  copilot: 'Copilot',
  kimi: 'Kimi',
  minimax: 'MiniMax',
  mistralVibe: 'Mistral Vibe',
  opencodeGo: 'OpenCode Go',
  zcode: 'ZCode',
  muse: 'Muse'
}

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function periodOf(minutes: unknown): Period | null {
  if (minutes === 300) return '5h'
  if (minutes === 10080) return 'week'
  return null
}

function toWindow(value: unknown, name: (raw: Json) => Pick<UsageWindow, 'scope' | 'period'>): UsageWindow[] {
  if (!isObject(value) || typeof value.usedPercent !== 'number') return []
  return [
    {
      ...name(value),
      percent: Math.min(100, Math.max(0, value.usedPercent)),
      resetsAt: typeof value.resetsAt === 'number' ? value.resetsAt : null
    }
  ]
}

function windowsOf(raw: Json): UsageWindow[] {
  if (Array.isArray(raw.buckets) && raw.buckets.length > 0) {
    return raw.buckets.flatMap((bucket) =>
      toWindow(bucket, (b) => ({
        scope: String(b.name ?? '').replace(/ Models$/, '') || null,
        period: periodOf(b.windowMinutes)
      }))
    )
  }
  return [
    ...toWindow(raw.session, (w) => ({ scope: null, period: periodOf(w.windowMinutes) ?? 'session' })),
    ...toWindow(raw.weekly, () => ({ scope: null, period: 'week' })),
    ...toWindow(raw.fableWeekly, () => ({ scope: 'Fable', period: 'week' })),
    ...toWindow(raw.monthly, () => ({ scope: null, period: 'month' }))
  ]
}

function balancesOf(raw: Json): AgentUsage['balances'] {
  const entries = isObject(raw.prepaidBalance) ? raw.prepaidBalance.entries : null
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry) =>
    isObject(entry) && typeof entry.total === 'number'
      ? [{ currency: String(entry.currencyCode ?? 'USD'), total: entry.total }]
      : []
  )
}

/** Turns `orca account list --json` into what the panel shows; agents that are not set up are left out. */
export function parseUsage(answer: unknown): AgentUsage[] {
  const result = isObject(answer) ? answer.result : null
  const limits = isObject(result) ? result.rateLimits : null
  if (!isObject(limits)) throw new Error('Orca returned no usage data')

  const agents = Object.keys(NAMES).flatMap((id): AgentUsage[] => {
    const raw = limits[id]
    if (!isObject(raw) || raw.status === 'unavailable') return []
    const windows = windowsOf(raw)
    const balances = balancesOf(raw)
    const failed = raw.status === 'error'
    if (!failed && windows.length === 0 && balances.length === 0) return []
    const meta = isObject(raw.usageMetadata) ? raw.usageMetadata : {}
    const signedOut = failed && (meta.signedOutAt != null || meta.failureKind === 'missing-credentials')
    return [
      {
        id,
        name: NAMES[id],
        plan: typeof raw.planType === 'string' ? raw.planType : null,
        state: signedOut ? 'signed-out' : failed ? 'error' : 'ok',
        error: failed && typeof raw.error === 'string' ? raw.error : null,
        windows,
        balances
      }
    ]
  })
  return agents.sort((a, b) => Number(a.state !== 'ok') - Number(b.state !== 'ok'))
}

/** The limit that is used up the most. */
export function tightest(agents: AgentUsage[]): { agent: AgentUsage; window: UsageWindow } | null {
  let top: { agent: AgentUsage; window: UsageWindow } | null = null
  for (const agent of agents) {
    for (const window of agent.windows) {
      if (!top || window.percent > top.window.percent) top = { agent, window }
    }
  }
  return top
}

export type Level = 'ok' | 'warn' | 'hot'
export const level = (percent: number): Level => (percent >= 90 ? 'hot' : percent >= 70 ? 'warn' : 'ok')
