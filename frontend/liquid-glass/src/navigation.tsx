import { useLayoutEffect } from 'react'
import { GlassLens } from '../vendor/liquid-glass/glass-lens'
import { GlassTabs } from '../vendor/liquid-glass/glass-tabs'
import {
  GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuItem,
} from '../vendor/liquid-glass/glass-menu'
import { GlassButtonGroup, GlassButtonGroupItem } from '../vendor/liquid-glass/glass-button-group'
import { Dots, labelOf, mount, place, replace, useDOM } from './shared'

function TaskLens({ nav }: { nav: HTMLElement }) {
  const key = useDOM(nav, () => nav.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.dataset.view ?? 'orders')
  useLayoutEffect(() => {
    for (const button of nav.querySelectorAll<HTMLButtonElement>('button[data-view]')) {
      const active = button.dataset.view === key
      button.setAttribute('aria-selected', String(active))
      button.querySelector('.liquid-task-highlight')?.toggleAttribute('data-glass-highlight', active)
    }
  }, [key, nav])
  return <GlassLens value={key} />
}

function MobileMenu({ source }: { source: HTMLElement }) {
  const items = useDOM(source, () => [...source.querySelectorAll<HTMLButtonElement>('button')].filter(button => !button.hidden))
  return <GlassMenu>
    <GlassMenuTrigger aria-label="운영표 메뉴" className="w-12 px-0"><Dots /></GlassMenuTrigger>
    <GlassMenuContent align="end" className="liquid-ops-menu" aria-label="운영표 메뉴">
      {items.map(button => <GlassMenuItem key={labelOf(button)} onSelect={() => button.click()}>{labelOf(button)}</GlassMenuItem>)}
    </GlassMenuContent>
  </GlassMenu>
}

function NativeTabs({ source, attribute }: { source: HTMLElement; attribute: string }) {
  const selection = useDOM(source, () => [...source.querySelectorAll<HTMLButtonElement>(`button[${attribute}]:not([hidden])`)])
  const current = selection.find(button => button.getAttribute('aria-pressed') === 'true')
  const options = selection.map(button => ({ value: button.getAttribute(attribute) ?? '', label: labelOf(button) }))
  return <GlassTabs aria-label={source.getAttribute('aria-label') ?? '선택'} size="lg" className="liquid-ops-tabs"
    options={options} value={current?.getAttribute(attribute) ?? null}
    onValueChange={next => selection.find(button => button.getAttribute(attribute) === next)?.click()} />
}

function Toolbar({ source }: { source: HTMLElement }) {
  const buttons = useDOM(source, () => [...source.querySelectorAll<HTMLButtonElement>('button')].filter(button => !button.hidden))
  return <GlassButtonGroup aria-label="마감 작업" size="lg" material="clear">
    {buttons.map(button => <GlassButtonGroupItem key={button.id} disabled={button.disabled}
      aria-label={button.getAttribute('aria-label') ?? undefined}
      aria-haspopup={button.getAttribute('aria-haspopup') === 'dialog' ? 'dialog' : undefined}
      onClick={() => button.click()}>{labelOf(button)}</GlassButtonGroupItem>)}
  </GlassButtonGroup>
}

function enhanceTaskTabs(nav: HTMLElement) {
  const tabs = [...nav.querySelectorAll<HTMLButtonElement>('button[data-view]')]
  nav.setAttribute('role', 'tablist')
  for (const tab of tabs) {
    tab.setAttribute('role', 'tab')
    const highlight = document.createElement('span')
    highlight.className = 'liquid-task-highlight'
    highlight.setAttribute('aria-hidden', 'true')
    tab.prepend(highlight)
  }
  nav.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    const directions: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }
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

export function enhanceReportNavigation() {
  for (const [selector, key] of [['.report-switcher', 'data-report'], ['.staff-suppliers', 'data-staff-supplier']]) {
    const source = document.querySelector<HTMLElement>(selector)
    if (source && !source.classList.contains('liquid-native')) {
      replace(source, <NativeTabs source={source} attribute={key} />, 'liquid-ops-tab-bar')
    }
  }
  const toolbar = document.querySelector<HTMLElement>('.closing-toolbar')
  if (toolbar && !toolbar.classList.contains('liquid-native')) replace(toolbar, <Toolbar source={toolbar} />, 'liquid-closing-toolbar')
}
