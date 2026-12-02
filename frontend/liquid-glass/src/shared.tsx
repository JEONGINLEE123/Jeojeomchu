import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { GlassLayer, type GlassLayerProps } from '../vendor/liquid-glass/glass-layer'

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

export function DOMContent({ source, nodes, className }: { source: Element; nodes: Node[]; className?: string }) {
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    body.current?.append(...nodes)
    return () => source.append(...nodes)
  }, [source, nodes])
  return <div className={className} ref={body} />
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

function NativeLayer({ host, options }: { host: HTMLElement; options: GlassLayerProps }) {
  useLayoutEffect(() => {
    const canvases = host.querySelectorAll(':scope > canvas')
    const layer = canvases.item(canvases.length - 1)
    if (layer) host.prepend(layer)
  }, [host])
  return <GlassLayer {...options} />
}

export function glassSurface(host: HTMLElement | null, options: GlassLayerProps = {}) {
  if (!host || host.dataset.liquidNativeHost) return
  host.dataset.liquidNativeHost = 'true'
  host.dataset.glassHost = ''
  return place(host, <NativeLayer host={host} options={options} />)
}

export function glassDisclosures(container: HTMLElement, selector: string) {
  const native = new Map<HTMLElement, ReturnType<typeof place> | undefined>()
  const options = { pull: false, optics: { shadow: .28, shadowOffset: .5 } }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting && entry.target.isConnected) {
      const host = entry.target as HTMLElement
      observer?.unobserve(host)
      native.set(host, glassSurface(host, options))
    }
  }, { rootMargin: '90px' }) : null
  const sync = () => {
    for (const [host, root] of native) if (!container.contains(host)) {
      observer?.unobserve(host)
      root?.unmount()
      native.delete(host)
    }
    for (const host of container.querySelectorAll<HTMLElement>(selector)) if (!native.has(host)) {
      if (observer) {
        native.set(host, undefined)
        observer.observe(host)
      } else native.set(host, glassSurface(host, options))
    }
  }
  new MutationObserver(sync).observe(container, { childList: true })
  sync()
}
