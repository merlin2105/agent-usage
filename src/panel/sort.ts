const KEY = 'order'
const EDGE = 40
let order: string[] = []

const container = document.getElementById('tiles')!
const tiles = () => Array.from(container.children) as HTMLElement[]
const shown = () => tiles().filter((tile) => !tile.hidden)

let dragging = false
let afterDrop: (() => void) | null = null

export async function loadOrder(): Promise<void> {
  const saved = await orca.storage.get(KEY)
  if (Array.isArray(saved)) order = saved.map(String)
}

/** Zeigt die Kacheln in gespeicherter Reihenfolge; neue kommen ans Ende. */
export function placeTiles(next: HTMLElement[]): void {
  const rank = (tile: HTMLElement) => {
    const index = order.indexOf(tile.dataset.tile!)
    return index < 0 ? order.length : index
  }
  container.replaceChildren(...next.sort((a, b) => rank(a) - rank(b)))
}

/** Führt `draw` sofort aus, während des Ziehens erst nach dem Loslassen. */
export function whenIdle(draw: () => void): void {
  if (dragging) afterDrop = draw
  else draw()
}

function save(): void {
  const now = tiles().map((tile) => tile.dataset.tile!)
  // Gerade nicht gelieferte Agenten behalten einen Eintrag.
  order = [...now, ...order.filter((id) => !now.includes(id))]
  void orca.storage.set(KEY, order)
}

/** Setzt den Nachbarn auf die andere Seite der gezogenen Kachel und lässt ihn dorthin gleiten. */
function swap(neighbour: HTMLElement, move: () => void): void {
  const before = neighbour.offsetTop
  move()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  neighbour.animate(
    [{ transform: `translateY(${before - neighbour.offsetTop}px)` }, { transform: 'none' }],
    { duration: 180, easing: 'ease-out' }
  )
}

function drag(tile: HTMLElement, start: PointerEvent): void {
  const grab = start.clientY - tile.getBoundingClientRect().top
  const from = tiles()
  let pointerY = start.clientY
  let active = false
  let frame = 0

  const follow = () => {
    if (pointerY < EDGE) scrollBy(0, -8)
    else if (pointerY > innerHeight - EDGE) scrollBy(0, 8)

    const lowest = container.offsetHeight - tile.offsetHeight
    const wanted = pointerY - grab - container.getBoundingClientRect().top
    const top = Math.max(0, Math.min(lowest, wanted))
    const middle = top + tile.offsetHeight / 2
    const half = (other: HTMLElement) => other.offsetTop + other.offsetHeight / 2
    // Bewegt werden die Nachbarn: die gezogene Kachel selbst bleibt im DOM stehen.
    for (;;) {
      const list = shown()
      const index = list.indexOf(tile)
      const previous = list[index - 1]
      const next = list[index + 1]
      if (previous && (top === 0 || middle < half(previous))) swap(previous, () => tile.after(previous))
      else if (next && (top === lowest || middle > half(next))) swap(next, () => tile.before(next))
      else break
    }
    tile.style.transform = `translateY(${top - tile.offsetTop}px)`
    frame = requestAnimationFrame(follow)
  }

  const move = (event: PointerEvent) => {
    pointerY = event.clientY
    if (active || Math.abs(pointerY - start.clientY) < 6) return
    active = dragging = true
    // Erst jetzt: vorher muss ein einfacher Klick beim Knopf ankommen.
    container.setPointerCapture(start.pointerId)
    tile.classList.add('dragging')
    follow()
  }

  const end = () => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
    if (!active) return
    cancelAnimationFrame(frame)
    dragging = false
    tile.classList.remove('dragging')
    tile.style.transform = ''
    if (tiles().some((other, index) => other !== from[index])) save()
    afterDrop?.()
    afterDrop = null
  }

  addEventListener('pointermove', move)
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
}

container.addEventListener('pointerdown', (event) => {
  const tile = (event.target as Element).closest<HTMLElement>('[data-tile]')
  if (tile && event.button === 0 && !dragging) drag(tile, event)
})
