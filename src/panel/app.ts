import type { AgentUsage, Snapshot, UsageWindow } from '../protocol'
import { level, tightest } from '../usage'
import { collapsible, el, loadCollapsed } from './dom'
import { LOGOS } from './logos'
import { mountMachine, showMachine } from './machine-card'
import { loadOrder, placeTiles, whenIdle } from './sort'

const byId = (id: string) => document.getElementById(id)!
const machine = byId('machine')
const hero = byId('hero')
const refreshButton = byId('refresh') as HTMLButtonElement
const RING = 2 * Math.PI * 42

let snapshot: Snapshot | null = null
/** Zuletzt gezeichnete Prozentwerte, damit Balken vom alten zum neuen Wert gleiten. */
const drawn = new Map<string, number>()

function logo(agent: AgentUsage): HTMLElement {
  const node = el('span', 'logo')
  // Nur mitgelieferte SVGs, nie Daten aus der Abfrage.
  if (LOGOS[agent.id]) node.innerHTML = LOGOS[agent.id]
  else node.textContent = agent.name[0]
  node.setAttribute('aria-hidden', 'true')
  return node
}

function until(at: number): string {
  const minutes = Math.ceil((at - Date.now()) / 60_000)
  if (minutes <= 0) return 'Reset fällig'
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  if (days > 0) return `Reset in ${days} Tg.${hours ? ` ${hours} Std.` : ''}`
  return `Reset in ${hours ? `${hours} Std. ` : ''}${minutes % 60} Min.`
}

function resetText(window: UsageWindow): HTMLElement {
  const node = el('span', 'reset')
  if (window.resetsAt) {
    node.dataset.at = String(window.resetsAt)
    node.textContent = until(window.resetsAt)
    node.title = new Date(window.resetsAt).toLocaleString('de-DE', { dateStyle: 'full', timeStyle: 'short' })
  }
  return node
}

function meter(agent: AgentUsage, window: UsageWindow): HTMLElement {
  const percent = Math.round(window.percent)
  const fill = el('i', '')
  const bar = el('div', 'bar', fill)
  bar.setAttribute('role', 'progressbar')
  bar.setAttribute('aria-label', `${agent.name} ${window.label}`)
  bar.setAttribute('aria-valuemin', '0')
  bar.setAttribute('aria-valuemax', '100')
  bar.setAttribute('aria-valuenow', String(percent))
  glide(`${agent.id}|${window.label}`, window.percent, (p) => {
    fill.style.width = `${p}%`
  })
  const node = el(
    'div',
    'meter',
    el('div', 'line', el('span', 'label', window.label), el('span', 'percent', `${percent} %`)),
    bar,
    resetText(window)
  )
  node.dataset.level = level(window.percent)
  return node
}

function glide(key: string, to: number, apply: (percent: number) => void): void {
  apply(drawn.get(key) ?? 0)
  drawn.set(key, to)
  requestAnimationFrame(() => requestAnimationFrame(() => apply(to)))
}

function card(agent: AgentUsage): HTMLElement {
  const head = [logo(agent), el('h2', '', agent.name)]
  if (agent.plan) head.push(el('span', 'plan', agent.plan))
  if (agent.state !== 'ok') {
    const note = el('span', 'note', agent.state === 'signed-out' ? 'nicht angemeldet' : 'Abruf fehlgeschlagen')
    if (agent.error) note.title = agent.error
    head.push(note)
  }
  for (const { currency, total } of agent.balances) {
    head.push(el('span', 'balance', total.toLocaleString('de-DE', { style: 'currency', currency })))
  }
  const node = el('article', 'card')
  node.dataset.agent = agent.id
  node.dataset.tile = agent.id
  node.dataset.state = agent.state
  if (agent.windows.length) {
    const brief = el('span', 'brief', ...agent.windows.map((w) => {
      const part = el('span', 'percent', `${Math.round(w.percent)} %`)
      part.title = w.label
      const item = el('span', '', part)
      item.dataset.level = level(w.percent)
      return item
    }))
    collapsible(node, agent.id, [...head, brief], el('div', 'meters', ...agent.windows.map((w) => meter(agent, w))))
  } else {
    node.append(el('div', 'head', ...head))
  }
  return node
}

function renderHero(agents: AgentUsage[]): void {
  const top = tightest(agents)
  hero.hidden = !top
  if (!top) return
  const percent = Math.round(top.window.percent)
  const ring = el('div', 'ring')
  ring.innerHTML =
    '<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">' +
    '<stop class="from"/><stop class="to" offset="1"/></linearGradient></defs>' +
    '<circle cx="50" cy="50" r="42"/><circle class="value" cx="50" cy="50" r="42"/></svg>'
  const arc = ring.querySelector<SVGCircleElement>('.value')!
  arc.style.strokeDasharray = String(RING)
  glide('hero', top.window.percent, (p) => {
    arc.style.strokeDashoffset = String(RING * (1 - p / 100))
  })
  ring.append(el('strong', '', String(percent), el('small', '', '%')))
  hero.dataset.level = level(top.window.percent)
  const summary = el(
    'div',
    'summary',
    el('b', '', `${top.agent.name} · ${top.window.label}`),
    el('span', 'free', `${100 - percent} % frei`),
    resetText(top.window)
  )
  collapsible(
    hero,
    'hero',
    [el('h2', '', 'Am stärksten genutzt'), el('span', 'brief', `${top.agent.name} ${percent} %`)],
    el('div', 'overview', ring, summary)
  )
}

function renderStatus(): void {
  if (!snapshot) return
  const { fetchedAt, error, agents } = snapshot
  const time = fetchedAt && new Date(fetchedAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  const status = byId('status')
  status.dataset.state = error ? 'error' : 'ok'
  status.title = error ?? ''
  status.textContent = error
    ? time
      ? `Abfrage fehlgeschlagen · Werte von ${time}`
      : `Abfrage fehlgeschlagen: ${error}`
    : agents.length
      ? `Live · Stand ${time}`
      : 'Noch kein Agent in Orca eingerichtet'
}

function show(next: Snapshot): void {
  snapshot = next
  renderStatus()
  whenIdle(() => {
    renderHero(next.agents)
    placeTiles([machine, hero, ...next.agents.map(card)])
  })
}

async function request(name: 'usage.get' | 'usage.refresh'): Promise<void> {
  refreshButton.disabled = true
  try {
    show(await orca.plugin.request(name))
  } catch (error) {
    show({
      agents: snapshot?.agents ?? [],
      fetchedAt: snapshot?.fetchedAt ?? null,
      error: error instanceof Error ? error.message : String(error)
    })
  } finally {
    refreshButton.disabled = false
  }
}

refreshButton.addEventListener('click', () => void request('usage.refresh'))
setInterval(() => {
  document.querySelectorAll<HTMLElement>('[data-at]').forEach((node) => {
    node.textContent = until(Number(node.dataset.at))
  })
}, 30_000)

async function start(): Promise<void> {
  await Promise.all([loadCollapsed(), loadOrder()]).catch((error) =>
    console.error('Gespeicherte Ansicht nicht lesbar', error)
  )
  mountMachine()
  orca.plugin.on('usage.changed', show)
  orca.plugin.on('machine.changed', showMachine)
  void orca.plugin.request('machine.get').then(showMachine, () => showMachine(null))
  await request('usage.get')
}
void start()
