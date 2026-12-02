import { useMemo, useRef } from 'react'
import { GlassSearch, type GlassSearchLayer } from '../vendor/liquid-glass/glass-search'
import { replace, glassDisclosures, glassSurface } from './shared'

export type Orders = {
  searchOptions: (query: string, scope: string) => SearchItem[]
  searchGlass: (query: string, scope: string) => void
  showSearchChoice: (value: string) => void
}
type SearchItem = { value: string; label: string; description?: string }

function SearchIcon({ kind }: { kind: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    {kind === 'recent' ? <path d="M12 7v5l3 2M4 12a8 8 0 1 0 2-5M4 4v4h4" /> :
      kind === 'category' ? <path d="M4 6h16M4 12h16M4 18h16" /> :
        <path d="M4 7l8-4 8 4v10l-8 4-8-4zm0 0l8 4 8-4m-8 4v10" />}
  </svg>
}

function OrderSearch({ orders, native }: { orders: Orders; native: HTMLInputElement }) {
  const scope = useRef('all')
  const filter = (query: string) => orders.searchGlass(query, scope.current)
  const layers = useMemo<GlassSearchLayer[]>(() => [
    { value: 'name', label: '품목명', icon: <SearchIcon kind="name" /> },
    { value: 'category', label: '분류', icon: <SearchIcon kind="category" /> },
    { value: 'recent', label: '최근 발주순', icon: <SearchIcon kind="recent" /> },
  ].map(layer => ({ ...layer, search: async query => orders.searchOptions(query, layer.value) })), [orders])
  return <GlassSearch label="품목명 또는 카테고리" placeholder="품목명 또는 카테고리 검색"
    layers={layers} limit={6} className="liquid-order-search" empty="일치하는 품목이 없습니다."
    optics={{ shadow: .45, shadowOffset: .55 }}
    onQueryChange={filter}
    onLayerChange={layer => { scope.current = layer ?? 'all'; filter(native.value) }}
    onAction={item => requestAnimationFrame(() => orders.showSearchChoice(item.value))} />
}

export function enhanceOrders(orders: Orders) {
  const input = document.querySelector<HTMLInputElement>('#item-search')
  const controls = input?.closest<HTMLElement>('.search-controls')
  if (!controls || !input) return
  const attach = () => {
    if (input.value) return
    replace(controls, <OrderSearch orders={orders} native={input} />, 'liquid-search')
    document.getElementById('order-search-scopes')?.classList.add('liquid-native')
    controls.closest('.order-search')?.classList.add('liquid-search-bar')
  }
  if (controls.contains(document.activeElement)) input.addEventListener('blur', attach, { once: true })
  else attach()
  const groups = document.querySelector<HTMLElement>('#categories')
  if (groups) glassDisclosures(groups, '.accordion > summary')
  glassSurface(document.querySelector<HTMLElement>('#finish-order'))
}
