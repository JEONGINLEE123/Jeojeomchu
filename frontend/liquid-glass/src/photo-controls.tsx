import { Checkbox } from '../vendor/liquid-glass/controls/Checkbox'
import { RangeSlider } from '../vendor/liquid-glass/controls/RangeSlider'
import { replace, useDOM } from './shared'

function RowSlider({ source }: { source: HTMLInputElement }) {
  const state = useDOM(source, () => ({ min: Number(source.min), max: Number(source.max), value: Number(source.value) }), 'italyguksi:photo-range')
  return <RangeSlider label="행 확인" min={state.min} max={Math.max(state.min + 1, state.max)} value={state.value}
    step={1} showValue={false} onChange={value => {
      source.value = String(Math.min(value, state.max))
      source.dispatchEvent(new Event('input', { bubbles: true }))
    }} />
}

function CarryCheck({ source, label }: { source: HTMLInputElement; label: HTMLLabelElement }) {
  const state = useDOM(label, () => ({ checked: source.checked, hidden: label.hidden, text: label.textContent?.trim() || '' }))
  return <div hidden={state.hidden}><Checkbox size="lg" label={state.text} checked={state.checked} onChange={checked => {
    source.checked = checked
    label.dispatchEvent(new Event('change'))
    source.dispatchEvent(new Event('change', { bubbles: true }))
  }} /></div>
}

export function enhancePhotoControls(dialog: HTMLElement) {
  const slider = dialog.querySelector<HTMLInputElement>('#photo-row-number')
  if (slider && !slider.classList.contains('liquid-native')) {
    replace(slider, <RowSlider source={slider} />, 'liquid-photo-range')
  }
  for (const input of dialog.querySelectorAll<HTMLInputElement>('.closing-carry-options input[type="checkbox"]')) {
    const label = input.closest('label')
    if (label && !label.classList.contains('liquid-native')) replace(label, <CarryCheck source={input} label={label} />, 'liquid-carry-check')
  }
}
