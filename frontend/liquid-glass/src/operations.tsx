import { GlassSelect } from '../vendor/liquid-glass/glass-select'
import { GlassActionButton } from '../vendor/liquid-glass/glass-action-button'
import {
  GlassAccordion, GlassAccordionList, GlassAccordionItem, GlassAccordionTrigger, GlassAccordionContent,
} from '../vendor/liquid-glass/glass-accordion'
import { DOMContent, glassSurface, labelOf, replace, useDOM } from './shared'

function Period({ source, label }: { source: HTMLSelectElement; label: string }) {
  const { options, value, disabled } = useDOM(source, () => ({
    value: source.value || null,
    options: [...source.options].map(option => ({ value: option.value, label: option.textContent ?? '', disabled: option.disabled })),
    disabled: source.disabled,
  }))
  return <GlassSelect label={label} options={options} value={value} disabled={disabled}
    className="liquid-period-select" onValueChange={next => {
      if (next === null || next === source.value) return
      source.value = next
      source.dispatchEvent(new Event('change', { bubbles: true }))
    }} />
}

function runCopy(source: HTMLButtonElement, feedback: HTMLElement) {
  return new Promise<void>((resolve, reject) => {
    const finish = (success: boolean) => {
      observer.disconnect()
      clearTimeout(timeout)
      if (success) resolve()
      else reject(new Error('복사가 완료되지 않았습니다.'))
    }
    const observer = new MutationObserver(() => {
      const status = labelOf(feedback)
      if (!status || /중입니다[.]?$/.test(status)) return
      finish(status.includes('복사했습니다'))
    })
    const timeout = window.setTimeout(() => finish(false), 20000)
    observer.observe(feedback, { childList: true, characterData: true, subtree: true, attributes: true })
    source.click()
    if (source.form && !source.form.checkValidity()) finish(false)
  })
}

function CopyAction({ button, feedback }: { button: HTMLButtonElement; feedback: HTMLElement }) {
  const state = useDOM(button, () => ({ text: labelOf(button), disabled: button.disabled, hidden: button.hidden }))
  return <GlassActionButton
    className="liquid-ops-copy"
    disabled={state.disabled}
    hidden={state.hidden}
    onAction={() => runCopy(button, feedback)}
    successLabel="복사됨"
    resetAfter={1400}
  >
    {state.text}
  </GlassActionButton>
}

function StaffAccordion({ source, content }: { source: HTMLDetailsElement; content: Element[] }) {
  const { hidden, open } = useDOM(source, () => ({ hidden: source.hidden, open: source.open }), 'toggle')
  return <div hidden={hidden}>
    <GlassAccordion variant="tiles" className="liquid-staff-accordion" value={open ? ['records'] : []}
      onValueChange={values => { source.open = values.includes('records') }}>
      <GlassAccordionList aria-label="직원식 내역">
        <GlassAccordionItem value="records">
          <GlassAccordionTrigger>내역 수정</GlassAccordionTrigger>
          <GlassAccordionContent>
            <DOMContent source={source} nodes={content} />
          </GlassAccordionContent>
        </GlassAccordionItem>
      </GlassAccordionList>
    </GlassAccordion>
  </div>
}

function look(id: string) { return document.getElementById(id) }

export function enhanceOperationsPane(panel: HTMLElement) {
  const cards = panel.querySelectorAll<HTMLElement>('.copy-card, .staff-receipt')
  for (const card of cards) glassSurface(card, { swell: false, pull: false, optics: { shadow: .32 } })
  for (const [buttonId, feedbackId] of [
    ['save-lunch', 'lunch-status'], ['copy-report', 'copy-status'], ['monthly-copy', 'monthly-status'],
  ]) {
    const button = panel.querySelector<HTMLButtonElement>(`#${buttonId}`)
    const feedback = look(feedbackId)
    if (button && feedback && !button.classList.contains('liquid-native')) {
      replace(button, <CopyAction button={button} feedback={feedback} />, 'liquid-ops-copy-host')
    }
  }
  for (const anchor of panel.querySelectorAll<HTMLElement>('.band-link, .photo-fill, #staff-calculate, #staff-copy')) {
    glassSurface(anchor)
  }
  const details = panel.querySelector<HTMLDetailsElement>('#staff-edit-list')
  if (details && !details.classList.contains('liquid-native')) {
    replace(details, <StaffAccordion source={details} content={[...details.children].filter(child => child.tagName !== 'SUMMARY')} />,
      'liquid-staff-details')
  }
  for (const [id, label] of [['monthly-year', '정산 연도'], ['monthly-month', '정산 월']]) {
    const select = panel.querySelector<HTMLSelectElement>(`#${id}`)
    if (select && !select.classList.contains('liquid-native')) replace(select, <Period source={select} label={label} />, 'liquid-ops-period')
  }
}

export function enhanceDialog(dialog: HTMLDialogElement) {
  glassSurface(dialog, { swell: false, pull: false, optics: { shadow: .3, borderAlpha: .12 } })
  for (const button of dialog.querySelectorAll<HTMLElement>('.dialog-actions button, .photo-tools button')) glassSurface(button)
}
