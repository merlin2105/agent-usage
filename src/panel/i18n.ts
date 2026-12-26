import type { Period, UsageWindow } from '../protocol'
import type { Level } from '../usage'

const en = {
  title: 'Usage',
  subtitle: 'all agents',
  refresh: 'Refresh',
  loading: 'Loading usage …',
  live: (time: string) => `Live · as of ${time}`,
  failed: (error: string) => `Update failed: ${error}`,
  failedOld: (time: string) => `Update failed · values from ${time}`,
  noAgents: 'No agent set up in Orca yet',
  resetDue: 'Reset due',
  resetIn: (span: string) => `Resets in ${span}`,
  day: 'd',
  hour: 'h',
  minute: 'min',
  signedOut: 'not signed in',
  agentFailed: 'update failed',
  mostUsed: 'Most used',
  free: (percent: string) => `${percent} free`,
  machine: 'Computer',
  memory: 'Memory',
  cores: (count: number) => `${count} cores`,
  levels: { ok: 'Normal', warn: 'Elevated', hot: 'Critical' } as Record<Level, string>,
  periods: { '5h': '5h', week: 'Week', month: 'Month', session: 'Session' } as Record<Period, string>
}

const de: typeof en = {
  title: 'Nutzung',
  subtitle: 'alle Agenten',
  refresh: 'Aktualisieren',
  loading: 'Lade Nutzungsdaten …',
  live: (time) => `Live · Stand ${time}`,
  failed: (error) => `Abfrage fehlgeschlagen: ${error}`,
  failedOld: (time) => `Abfrage fehlgeschlagen · Werte von ${time}`,
  noAgents: 'Noch kein Agent in Orca eingerichtet',
  resetDue: 'Reset fällig',
  resetIn: (span) => `Reset in ${span}`,
  day: 'Tg.',
  hour: 'Std.',
  minute: 'Min.',
  signedOut: 'nicht angemeldet',
  agentFailed: 'Abruf fehlgeschlagen',
  mostUsed: 'Am stärksten genutzt',
  free: (percent) => `${percent} frei`,
  machine: 'Rechner',
  memory: 'Speicher',
  cores: (count) => `${count} Kerne`,
  levels: { ok: 'Normal', warn: 'Erhöht', hot: 'Kritisch' },
  periods: { '5h': '5h', week: 'Wo.', month: 'Monat', session: 'Sitzung' }
}

const language = orca.locale.toLowerCase().split('-')[0]
export const t = language === 'de' ? de : en
/** Numbers and dates follow the language of the text. */
export const locale = language === 'de' || language === 'en' ? orca.locale : 'en'

const percentFormat = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
export const percent = (value: number) => percentFormat.format(value / 100)

export const windowLabel = ({ scope, period }: UsageWindow) =>
  [scope, period && t.periods[period]].filter(Boolean).join(' ')
