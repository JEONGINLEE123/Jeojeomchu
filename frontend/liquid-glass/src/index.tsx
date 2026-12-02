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
    if (['staff', 'lunch', 'closing', 'monthly'].includes(name)) {
      const panel = document.getElementById(name)
      if (panel) useModule(import('./operations'), module => module.enhanceOperationsPane(panel))
      if (name === 'staff' || name === 'closing') useModule(import('./navigation'), module => module.enhanceReportNavigation())
    }
  }
  const nav = document.getElementById('task-menu')
  if (nav) new MutationObserver(view).observe(nav, { attributes: true, attributeFilter: ['aria-pressed'], subtree: true })
  view()

  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog')) {
    new MutationObserver(() => {
      if (!dialog.open) return
      useModule(import('./operations'), module => module.enhanceDialog(dialog))
      if (dialog.id === 'saved-closing-review') useModule(import('./photo-controls'), module => module.enhancePhotoControls(dialog))
    }).observe(dialog, { attributes: true, attributeFilter: ['open'] })
  }
  const inspector = document.getElementById('photo-inspector')
  const photo = document.getElementById('closing-photo')
  if (inspector && photo) new MutationObserver(() => {
    if (!inspector.hidden) useModule(import('./photo-controls'), module => module.enhancePhotoControls(photo))
  }).observe(inspector, { attributes: true, attributeFilter: ['hidden'] })
}
