export function el(tag: string, className: string, ...children: (Node | string)[]): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  node.append(...children)
  return node
}

const KEY = 'collapsed'
let collapsed = new Set<string>()

/** Vor dem ersten Zeichnen laden, damit nichts sichtbar zuklappt. */
export async function loadCollapsed(): Promise<void> {
  const saved = await orca.storage.get(KEY)
  if (Array.isArray(saved)) collapsed = new Set(saved.map(String))
}

/** Füllt `node` mit einer anklickbaren Kopfzeile und dem Bereich, den sie auf- und zuklappt. */
export function collapsible(node: HTMLElement, id: string, head: HTMLElement[], body: HTMLElement): void {
  const chevron = el('span', 'chevron')
  chevron.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
  const button = el('button', 'head', ...head, chevron)
  button.setAttribute('type', 'button')
  const apply = () => {
    node.classList.toggle('collapsed', collapsed.has(id))
    button.setAttribute('aria-expanded', String(!collapsed.has(id)))
  }
  button.addEventListener('click', () => {
    if (!collapsed.delete(id)) collapsed.add(id)
    apply()
    void orca.storage.set(KEY, [...collapsed])
  })
  body.classList.add('body')
  apply()
  node.replaceChildren(button, body)
}
