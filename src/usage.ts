import type { AgentUsage, UsageWindow } from './protocol'

type Json = Record<string, unknown>

/** Reihenfolge wie in Orcas Nutzungsmenü. */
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

function period(minutes: unknown, fallback: string): string {
  if (minutes === 300) return '5h'
  if (minutes === 10080) return 'Wo.'
  return fallback
}

function toWindow(value: unknown, label: (raw: Json) => string): UsageWindow[] {
  if (!isObject(value) || typeof value.usedPercent !== 'number') return []
  return [
    {
      label: label(value),
      percent: Math.min(100, Math.max(0, value.usedPercent)),
      resetsAt: typeof value.resetsAt === 'number' ? value.resetsAt : null
    }
  ]
}

function windowsOf(raw: Json): UsageWindow[] {
  if (Array.isArray(raw.buckets) && raw.buckets.length > 0) {
    return raw.buckets.flatMap((bucket) =>
      toWindow(bucket, (b) => {
        const name = String(b.name ?? '').replace(/ Models$/, '')
        return `${name} ${period(b.windowMinutes, '')}`.trim()
      })
    )
  }
  return [
    ...toWindow(raw.session, (w) => period(w.windowMinutes, 'Sitzung')),
    ...toWindow(raw.weekly, () => 'Wo.'),
    ...toWindow(raw.fableWeekly, () => 'Fable Wo.'),
    ...toWindow(raw.monthly, () => 'Monat')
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

/** Macht aus `orca account list --json` die Anzeige; nicht eingerichtete Agenten fallen weg. */
export function parseUsage(answer: unknown): AgentUsage[] {
  const result = isObject(answer) ? answer.result : null
  const limits = isObject(result) ? result.rateLimits : null
  if (!isObject(limits)) throw new Error('Orca hat keine Nutzungsdaten geliefert')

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

/** Das Limit, das am weitesten ausgeschöpft ist. */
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
