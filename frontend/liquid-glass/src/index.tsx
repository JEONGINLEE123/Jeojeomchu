import type { Orders } from './orders'

const useModule = <T,>(task: Promise<T>, callback: (module: T) => void) => {
  task.then(callback).catch(error => console.error('이태리국시 Liquid Glass', error))
}

export function enhanceOperations(orders: Orders) {
  useModule(import('./navigation'), module => module.enhanceNavigation())
  const visit = new Set<string>()
  const view = () => {
    const name = document.querySelector<HTMLButtonElement>('#task-menu [aria-pressed="true"]')?.dataset.view
    if (!name || visit.has(name)) return
    visit.add(name)
    if (name === 'orders') useModule(import('./orders'), module => module.enhanceOrders(orders))
    if (name === 'staff' || name === 'closing') {
      useModule(import('./navigation'), module => module.enhanceReportNavigation(name))
    }
  }
  const nav = document.getElementById('task-menu')
  if (nav) new MutationObserver(view).observe(nav, { attributes: true, attributeFilter: ['aria-pressed'], subtree: true })
  view()

}
