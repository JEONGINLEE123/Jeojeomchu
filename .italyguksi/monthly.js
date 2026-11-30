import { formatMonthlyClose, mergeMonthlyFields, monthlyMenu, monthlyPayments, monthlySalesFields } from './monthly-model.mjs';
import { amount, wholeNumberInput, paymentWarning, showCalculatedAmount } from './sales-calculation.mjs';
import { copyText, prepareSavedCopy, requestSales } from './sales.js';
import { emptyPhotoFields } from './photo-fields.mjs';
import { initBandShare } from './band-share.js';

export function initMonthlyClosing({ byId, element, feedback, today, drafts, save, closingPhoto }) {
  const year = byId('monthly-year');
  const month = byId('monthly-month');
  const preview = byId('monthly-report');
  const copy = byId('monthly-copy');
  const retry = byId('monthly-retry');
  const conflictsBox = byId('monthly-conflicts');
  const status = byId('monthly-status');
  const photo = byId('monthly-photo-open');
  const photoStatus = byId('monthly-photo-status');
  const inputs = new Map();
  const menuSummaries = new Map();
  const numberFormat = new Intl.NumberFormat('ko-KR');
  let active;
  const band = initBandShare({
    root: byId('monthly-band'), element, feedback,
    getScope: () => active?.loaded && !byId('monthly').hidden ? active.period : null,
    getText: () => preview.value,
  });

  function addOption(select, value, label) {
    const option = element('option', '', label);
    option.value = value;
    select.append(option);
  }

  const [currentYear, currentMonth] = today().split('-');
  const years = new Set([currentYear, ...Object.keys(drafts).map(key => key.slice(0, 4))]);
  function renderYears(selected) {
    years.add(selected);
    year.replaceChildren();
    for (const value of [...years].sort().reverse()) addOption(year, value, value + '년');
    addOption(year, 'other', '다른 연도…');
    year.value = selected;
  }
  renderYears(currentYear);
  requestSales('monthly-years').then(({ record }) => {
    if (Array.isArray(record)) record.forEach(value => years.add(value));
    renderYears(year.value);
  }).catch(() => {});
  for (let value = 1; value <= 12; value++) addOption(month, String(value).padStart(2, '0'), value + '월');
  month.value = currentMonth;

  const hasValues = sheet => Object.keys(sheet.fields).length > 0;
  const serverVersion = sheet => sheet.record?.savedAt || null;
  const isConflict = sheet => Boolean(sheet.conflicts?.length);
  const visibleFields = (fields = {}) => Object.fromEntries(Object.entries(fields).filter(([key]) => inputs.has(key)));

  function renderPreview(sheet) {
    const calculated = monthlyPayments(sheet.fields);
    for (const [key] of monthlySalesFields) showCalculatedAmount(inputs.get(key), sheet.fields[key], calculated[key]);
    let total = 0;
    let entered = false;
    for (const [category, items] of monthlyMenu) {
      const quantities = items.map(([key]) => amount(sheet.fields[key])).filter(value => value !== null);
      const subtotal = quantities.reduce((sum, value) => sum + value, 0);
      menuSummaries.get(category).textContent = quantities.length ? category + ' · ' + numberFormat.format(subtotal) + '개' : category;
      total += subtotal;
      entered ||= quantities.length > 0;
    }
    byId('monthly-quantity-total').textContent = entered ? '입력 수량 합계 ' + numberFormat.format(total) + '개' : '';
    byId('monthly-difference').textContent = paymentWarning(calculated, 'easy-pay');
    photo.hidden = !emptyPhotoFields('monthly', monthlyPhotoValues(sheet, calculated)).length;
    preview.value = formatMonthlyClose(sheet.period, sheet.fields, calculated);
    copy.textContent = hasValues(sheet) ? '저장·복사 후 밴드 열기' : '양식 복사 후 밴드 열기';
    band.refresh();
  }

  function renderControls(sheet) {
    for (const [key, input] of inputs) {
      input.value = sheet.fields[key] || '';
      input.disabled = !sheet.loaded || sheet.saving || isConflict(sheet);
    }
    year.disabled = month.disabled = Boolean(sheet.saving);
    copy.disabled = !sheet.loaded || sheet.saving || isConflict(sheet);
    retry.hidden = !sheet.failedRead;
    conflictsBox.replaceChildren();
    conflictsBox.hidden = !isConflict(sheet);
    for (const key of sheet.conflicts || []) {
      const row = element('div', 'section-actions');
      row.append(element('strong', '', inputs.get(key).labels[0].firstChild.textContent));
      for (const [title, value] of [['내 입력', sheet.fields[key]], ['서버', sheet.record?.fields?.[key]]]) {
        const button = element('button', 'quiet', title + ' ' + (value ?? '빈칸'));
        button.type = 'button';
        button.onclick = () => {
          if (value === undefined) delete sheet.fields[key];
          else sheet.fields[key] = value;
          sheet.conflicts = sheet.conflicts.filter(item => item !== key);
          sheet.base[key] = sheet.record?.fields?.[key];
          if (!sheet.conflicts.length) acceptBase(sheet);
          remember(sheet);
          feedback(status, sheet.conflicts.length ? '남은 항목의 값을 선택하세요.' : '선택한 값으로 저장할 수 있습니다.');
          renderControls(sheet);
        };
        row.append(button);
      }
      conflictsBox.append(row);
    }
    renderPreview(sheet);
  }

  function remember(sheet) {
    drafts[sheet.period] = { fields: sheet.fields, base: sheet.base, version: sheet.version };
    save();
  }
  function acceptBase(sheet) {
    sheet.base = { ...sheet.record?.fields };
    sheet.version = serverVersion(sheet);
  }
  function rebase(sheet) {
    const saved = visibleFields(sheet.record?.fields);
    if (sheet.base) {
      const merged = mergeMonthlyFields(sheet.base, sheet.fields, saved);
      sheet.fields = merged.fields;
      sheet.conflicts = merged.conflicts;
      // Remote-only changes become the baseline even while other fields await a choice.
      for (const key of new Set([...Object.keys(saved), ...Object.keys(sheet.base)])) {
        if (!sheet.conflicts.includes(key)) {
          if (saved[key] === undefined) delete sheet.base[key];
          else sheet.base[key] = saved[key];
        }
      }
    } else {
      sheet.conflicts = [...new Set([...Object.keys(saved), ...Object.keys(sheet.fields)])]
        .filter(key => saved[key] !== sheet.fields[key]);
      sheet.base = { ...saved };
      for (const key of sheet.conflicts) sheet.base[key] = '__legacy__';
    }
    if (!sheet.conflicts.length) acceptBase(sheet);
    remember(sheet);
  }

  function numericRow(key, name) {
    const label = element('label', 'monthly-row');
    const input = element('input');
    input.id = 'monthly-' + key;
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.disabled = true;
    input.addEventListener('input', () => {
      const value = wholeNumberInput(input.value);
      if (value === null) {
        input.value = active.fields[key] || '';
        feedback(status, '숫자만 입력해 주세요.', true);
        return;
      }
      input.value = value;
      if (value) active.fields[key] = value;
      else delete active.fields[key];
      remember(active);
      renderPreview(active);
      if (!isConflict(active)) feedback(status, '');
    });
    inputs.set(key, input);
    label.append(element('span', '', name), input);
    return label;
  }

  byId('monthly-sales-fields').append(...monthlySalesFields.map(([key, label]) => numericRow(key, label)));
  for (const [category, items] of monthlyMenu) {
    const details = element('details', 'accordion closing-section');
    const body = element('div', 'accordion-body monthly-rows');
    body.append(...items.map(([key, label]) => numericRow(key, label)));
    const summary = element('summary', '', category);
    menuSummaries.set(category, summary);
    details.append(summary, body);
    byId('monthly-menu-fields').append(details);
  }

  async function open() {
    if (active?.saving) return;
    const period = year.value + '-' + month.value;
    const draft = drafts[period];
    const sheet = { period, base: draft?.base && { ...draft.base }, fields: visibleFields(draft?.fields), version: draft?.version ?? null };
    active = sheet;
    renderControls(sheet);
    feedback(photoStatus, '');
    feedback(status, '월말정산을 불러오는 중입니다.');
    try {
      const { record } = await requestSales('monthly/' + period);
      if (active !== sheet) return;
      sheet.record = record;
      sheet.loaded = true;
      const savedFields = visibleFields(record?.fields);
      const alreadySaved = draft && record && Object.keys(sheet.fields).length === Object.keys(savedFields).length &&
        Object.entries(sheet.fields).every(([key, value]) => savedFields[key] === value);
      if (!draft || alreadySaved) {
        sheet.fields = savedFields;
        sheet.version = serverVersion(sheet);
        if (alreadySaved) {
          delete drafts[period];
          save();
        }
      }
      if (draft && !alreadySaved && sheet.version !== serverVersion(sheet)) rebase(sheet);
      else acceptBase(sheet);
      if (isConflict(sheet)) feedback(status, '동시에 바뀐 항목에서 저장할 값을 선택하세요.', true);
      else feedback(status, record && !draft ? '저장된 월말정산을 불러왔습니다.' : '');
    } catch {
      if (active !== sheet) return;
      sheet.failedRead = true;
      feedback(status, '월말정산을 불러오지 못했습니다. 다시 시도해 주세요.', true);
    }
    renderControls(sheet);
  }

  year.addEventListener('change', () => {
    if (year.value === 'other') {
      const prior = active?.period.slice(0, 4) || currentYear;
      const chosen = window.prompt('정산 연도를 입력하세요 (2000~2099)', prior)?.trim();
      renderYears(/^20\d\d$/.test(chosen || '') ? chosen : prior);
      if (year.value === prior) return;
    }
    open();
  });
  month.addEventListener('change', open);
  retry.addEventListener('click', open);
  function monthlyPhotoValues(sheet, calculated = monthlyPayments(sheet.fields)) {
    if (active !== sheet || !sheet.loaded || sheet.saving || isConflict(sheet) || byId('monthly').hidden) return null;
    return calculated;
  }

  photo.addEventListener('click', () => {
    const sheet = active;
    feedback(photoStatus, '');
    closingPhoto.open({
      mode: 'monthly', period: sheet.period,
      values: () => monthlyPhotoValues(sheet),
      onApply(fields) {
        Object.assign(sheet.fields, fields);
        remember(sheet);
        renderControls(sheet);
        feedback(photoStatus, '빈칸 ' + Object.keys(fields).length + '개를 채웠습니다.');
      },
    });
  });
  copy.addEventListener('click', async () => {
    const sheet = active;
    if (!hasValues(sheet)) {
      const bandDraft = band.snapshot(preview.value);
      const copied = await copyText(bandDraft.text);
      if (active !== sheet) return;
      feedback(status, copied ? '빈 양식을 복사했습니다.' : '밴드에서 문안을 확인해 주세요.', !copied);
      band.openPrepared(bandDraft);
      return;
    }
    const completeCopy = prepareSavedCopy();
    sheet.saving = true;
    renderControls(sheet);
    feedback(status, '월말정산을 저장하는 중입니다.');
    try {
      const { status: code, record } = await requestSales('monthly/' + sheet.period, { fields: sheet.fields, version: sheet.version, base: sheet.base });
      sheet.record = record;
      if (code === 409) {
        completeCopy(null);
        rebase(sheet);
        feedback(status, '동시에 바뀐 항목에서 저장할 값을 선택하세요.', true);
      } else {
        sheet.fields = visibleFields(record.fields);
        acceptBase(sheet);
        renderPreview(sheet);
        const bandDraft = band.snapshot(record.report);
        const copied = await completeCopy(record.report);
        delete drafts[sheet.period];
        save();
        feedback(status, copied ? '월말정산을 저장하고 문안을 복사했습니다.' : '월말정산을 저장했습니다. 밴드에서 문안을 확인해 주세요.', !copied);
        band.openPrepared(bandDraft);
      }
    } catch {
      completeCopy(null);
      feedback(status, '월말정산을 저장하지 못했습니다. 다시 시도해 주세요.', true);
    } finally {
      sheet.saving = false;
      renderControls(sheet);
    }
  });
  return { open };
}
