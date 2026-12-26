import { LIMITS, machineLevel } from '../machine'
import type { Machine } from '../protocol'
import type { Level } from '../usage'
import { collapsible, el } from './dom'
import { locale, percent, t } from './i18n'

const POINTS = 60
const gib = (bytes: number) => (bytes / 1024 ** 3).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** Maps percent onto the drawing area, which is 32 high. */
const y = (percent: number) => 30 - percent * 0.28

function gauge(kind: keyof typeof LIMITS, title: string) {
  const value = el('span', 'value')
  const detail = el('span', 'detail')
  const dot = el('i', 'dot')
  const chart = el('div', 'chart')
  const { warn, hot } = LIMITS[kind]
  const id = `spark-${kind}`
  const at = (percent: number) => 1 - percent / 100
  chart.innerHTML =
    `<svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><defs>` +
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y(100)}" y2="${y(0)}">` +
    `<stop class="hot" offset="${at(hot)}"/><stop class="warn" offset="${at(hot)}"/>` +
    `<stop class="warn" offset="${at(warn)}"/><stop class="ok" offset="${at(warn)}"/></linearGradient></defs>` +
    `<path class="area" fill="url(#${id})"/><path class="curve" stroke="url(#${id})"/></svg>`
  chart.append(dot)
  const node = el('div', 'gauge', el('span', 'label', title), el('div', 'reading', value, detail), chart)

  return {
    node,
    draw(history: number[], text: string): Level {
      const now = history[history.length - 1]
      const points = history.map((p, i) => {
        const x = 100 - ((history.length - 1 - i) * 100) / (POINTS - 1)
        return `${x.toFixed(2)} ${y(p).toFixed(2)}`
      })
      const curve = `M${points.join('L')}`
      const first = points[0].split(' ')[0]
      chart.querySelector('.curve')!.setAttribute('d', curve)
      chart.querySelector('.area')!.setAttribute('d', `${curve}L100 32L${first} 32Z`)
      dot.style.top = `${(y(now) / 32) * 100}%`
      value.replaceChildren(String(Math.round(now)), el('small', '', '%'))
      detail.textContent = text
      node.dataset.level = machineLevel(kind, now)
      return machineLevel(kind, now)
    }
  }
}

const card = document.getElementById('machine')!
const state = el('span', 'state')
const brief = el('span', 'brief')
const cpu = gauge('cpu', 'CPU')
const memory = gauge('memory', t.memory)

export function mountMachine(): void {
  collapsible(card, 'machine', [el('h2', '', t.machine), brief, state], el('div', 'gauges', cpu.node, memory.node))
}

export function showMachine(machine: Machine | null): void {
  card.hidden = !machine
  if (!machine) return
  const levels = [
    cpu.draw(machine.cpu, t.cores(machine.cores)),
    memory.draw(machine.memory, `${gib(machine.memoryUsed)}/${gib(machine.memoryTotal)} GB`)
  ]
  const worst = levels.includes('hot') ? 'hot' : levels.includes('warn') ? 'warn' : 'ok'
  card.dataset.level = worst
  state.textContent = t.levels[worst]
  const last = (history: number[]) => percent(history[history.length - 1])
  brief.textContent = `CPU ${last(machine.cpu)} · RAM ${last(machine.memory)}`
}
