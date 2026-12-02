import { useEffect, useState, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

export function mount(parent: Element, view: ReactNode, className: string, legacy?: HTMLElement) {
  const host = document.createElement('div')
  host.className = className
  parent.insertBefore(host, legacy ?? null)
  let failed = false
  const root = createRoot(host, {
    onUncaughtError(error) {
      failed = true
      host.hidden = true
      legacy?.classList.remove('liquid-native')
      console.error('이태리국시 Liquid Glass', error)
    },
  })
  flushSync(() => root.render(view))
  if (!failed && host.firstElementChild) legacy?.classList.add('liquid-native')
  return host
}

export function replace(legacy: HTMLElement | null, view: ReactNode, className: string) {
  if (legacy?.parentElement) return mount(legacy.parentElement, view, className, legacy)
}

export function useDOM<T>(source: Element, read: () => T, event = 'change') {
  const [value, setValue] = useState(read)
  useEffect(() => {
    const update = () => setValue(read())
    const observer = new MutationObserver(update)
    observer.observe(source, { attributes: true, childList: true, characterData: true, subtree: true })
    source.addEventListener(event, update)
    update()
    return () => {
      observer.disconnect()
      source.removeEventListener(event, update)
    }
  }, [source, event])
  return value
}

export function labelOf(element: Element | null) {
  return element?.textContent?.replace(/\s+/g, ' ').trim() || ''
}

export function Dots() {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
  </svg>
}

export function place(host: HTMLElement, view: ReactNode) {
  const root = createRoot(document.createElement('div'))
  root.render(createPortal(view, host))
  return root
}
