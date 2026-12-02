import { useLayoutEffect } from 'react'
import { GlassLens } from '../vendor/liquid-glass/glass-lens'
import { GlassTabs } from '../vendor/liquid-glass/glass-tabs'
import {
  GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuItem,
} from '../vendor/liquid-glass/glass-menu'
import { Dots, labelOf, mount, place, replace, useDOM } from './shared'

function TaskLens({ nav }: { nav: HTMLElement }) {
  const key = useDOM(nav, () => nav.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.dataset.view ?? 'orders')
  useLayoutEffect(() => {
    for (const button of nav.querySelectorAll<HTMLButtonElement>('button[data-view]')) {
      const active = button.dataset.view === key
      button.setAttribute('aria-selected', String(active))
      button.tabIndex = active ? 0 : -1
      button.querySelector('.liquid-task-highlight')?.toggleAttribute('data-glass-highlight', active)
    }
  }, [key, nav])
  return <GlassLens value={key} />
}

function MobileMenu({ source }: { source: HTMLElement }) {
  const items = useDOM(source, () => [...source.querySelectorAll<HTMLButtonElement>('button')].filter(button => !button.hidden))
  return <GlassMenu>
    <GlassMenuTrigger aria-label="운영표 메뉴" className="ops-menu-trigger" data-glass-fill=""><Dots /></GlassMenuTrigger>
    <GlassMenuContent align="end" sideOffset={5} className="liquid-ops-menu" aria-label="운영표 메뉴">
      {items.map(button => <GlassMenuItem key={labelOf(button)} onSelect={() => button.click()}>{labelOf(button)}</GlassMenuItem>)}
    </GlassMenuContent>
  </GlassMenu>
}

function NativeTabs({ source, attribute }: { source: HTMLElement; attribute: string }) {
  const selection = useDOM(source, () => [...source.querySelectorAll<HTMLButtonElement>(`button[${attribute}]:not([hidden])`)])
  const current = selection.find(button => button.getAttribute('aria-pressed') === 'true')
  const options = selection.map(button => {
    const text = labelOf(button)
    return { value: button.getAttribute(attribute) ?? '', 'aria-label': text,
      label: <span aria-hidden="true" data-glass-skip="" data-lens-label={text}>{text}</span> }
  })
  return <GlassTabs aria-label={source.getAttribute('aria-label') ?? '선택'} size="lg" className="liquid-ops-tabs"
    highlightClassName="ops-tab-selection"
    options={options} value={current?.getAttribute(attribute) ?? null}
    onValueChange={next => selection.find(button => button.getAttribute(attribute) === next)?.click()} />
}

function enhanceTaskTabs(nav: HTMLElement) {
  const tabs = [...nav.querySelectorAll<HTMLButtonElement>('button[data-view]')]
  nav.setAttribute('role', 'tablist')
  for (const tab of tabs) {
    tab.setAttribute('role', 'tab')
    tab.id = `task-${tab.dataset.view}`
    const label = tab.querySelector<HTMLElement>('.task-label')
    if (label) {
      label.dataset.lensLabel = labelOf(label)
      label.dataset.glassSkip = ''
      label.setAttribute('aria-hidden', 'true')
      if (!tab.hasAttribute('aria-label')) tab.setAttribute('aria-label', label.dataset.lensLabel)
    }
    const pane = document.getElementById(tab.getAttribute('aria-controls') ?? '')
    if (pane) {
      pane.setAttribute('role', 'tabpanel')
      pane.setAttribute('aria-labelledby', tab.id)
    }
    const highlight = document.createElement('span')
    highlight.className = 'liquid-task-highlight'
    highlight.setAttribute('aria-hidden', 'true')
    tab.prepend(highlight)
  }
  nav.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    const columns = matchMedia('(max-width: 689px)').matches ? 3 : 1
    const directions: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }
    const step = directions[event.key]
    if (!step && event.key !== 'Home' && event.key !== 'End') return
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + step + tabs.length) % tabs.length
    event.preventDefault()
    tabs[next].click()
    tabs[next].focus({ preventScroll: true })
  })
  nav.classList.add('liquid-task-nav')
  place(nav, <TaskLens nav={nav} />)
}

export function enhanceNavigation() {
  const nav = document.querySelector<HTMLElement>('#task-menu')
  if (nav) enhanceTaskTabs(nav)
  const header = document.querySelector<HTMLElement>('.header-actions')
  if (header?.parentElement) {
    mount(header.parentElement, <MobileMenu source={header} />, 'liquid-ops-header')
    header.classList.add('liquid-ops-legacy-header')
  }
}

export function enhanceReportNavigation(view: 'staff' | 'closing') {
  const [selector, attribute] = view === 'staff'
    ? ['.staff-suppliers', 'data-staff-supplier'] : ['.report-switcher', 'data-report']
  const source = document.querySelector<HTMLElement>(selector)
  if (source) replace(source, <NativeTabs source={source} attribute={attribute} />, 'liquid-ops-tab-bar')
}
