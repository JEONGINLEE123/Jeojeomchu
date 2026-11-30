import { formatMonthlyClose, monthlyMenu, monthlyPayments, monthlySalesFields } from './monthly-model.mjs';
import { amount, paymentWarning, showCalculatedAmount } from './sales-calculation.mjs';
import { copyText, requestSales } from './sales.js';
import { initBandShare } from './band-share.js';

export function initMonthlyClosing({ byId, element, feedback, today, drafts, save, closingPhoto }) {
  const year = byId('monthly-year');
  const month = byId('monthly-month');
  const preview = byId('monthly-report');
  const copy = byId('monthly-copy');
  const retry = byId('monthly-retry');
  const reload = byId('monthly-reload');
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

  for (let value = 2099; value >= 2000; value--) addOption(year, value, value + '년');
  for (let value = 1; value <= 12; value++) addOption(month, String(value).padStart(2, '0'), value + '월');
  const [currentYear, currentMonth] = today().split('-');
  year.value = currentYear;
  month.value = currentMonth;

  const hasValues = sheet => Object.keys(sheet.fields).length > 0;
  const serverVersion = sheet => sheet.record?.savedAt || null;
  const isConflict = sheet => sheet.loaded && sheet.version !== serverVersion(sheet);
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
    preview.value = formatMonthlyClose(sheet.period, sheet.fields, calculated);
    copy.textContent = hasValues(sheet) ? '저장·복사 후 밴드 열기' : '양식 복사';
    band.refresh();
  }

  function renderControls(sheet) {
    for (const [key, input] of inputs) {
      input.value = sheet.fields[key] || '';
      input.disabled = !sheet.loaded || sheet.saving;
    }
    year.disabled = month.disabled = Boolean(sheet.saving);
    copy.disabled = !sheet.loaded || sheet.saving || isConflict(sheet);
    photo.disabled = copy.disabled;
    retry.hidden = !sheet.failedRead;
    reload.hidden = !isConflict(sheet);
    renderPreview(sheet);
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
      const raw = input.value.normalize('NFKC').trim();
      const value = raw.replaceAll(',', '');
      if (!/^\d{0,12}$/.test(value) || (raw.includes(',') && !/^\d{1,3}(?:,\d{3})+$/.test(raw))) {
        input.value = active.fields[key] || '';
        feedback(status, '숫자만 입력해 주세요.', true);
        return;
      }
      input.value = value;
      if (value) active.fields[key] = value;
      else delete active.fields[key];
      drafts[active.period] = { fields: active.fields, version: active.version };
      save();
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
    const sheet = { period, fields: visibleFields(draft?.fields), version: draft?.version ?? null };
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
      if (isConflict(sheet)) feedback(status, '다른 기기에서 이 달 정산을 저장했습니다. 서버 기록을 확인해 주세요.', true);
      else feedback(status, record && !draft ? '저장된 월말정산을 불러왔습니다.' : '');
    } catch {
      if (active !== sheet) return;
      sheet.failedRead = true;
      feedback(status, '월말정산을 불러오지 못했습니다. 다시 시도해 주세요.', true);
    }
    renderControls(sheet);
  }

  year.addEventListener('change', open);
  month.addEventListener('change', open);
  retry.addEventListener('click', open);
  reload.addEventListener('click', () => {
    if (!window.confirm('이 기기의 초안을 서버에 저장된 월말정산으로 바꿀까요?')) return;
    delete drafts[active.period];
    save();
    open();
  });
  photo.addEventListener('click', () => {
    const sheet = active;
    feedback(photoStatus, '');
    closingPhoto.open({
      mode: 'monthly', period: sheet.period,
      values: () => active === sheet && !sheet.saving && !isConflict(sheet) ? sheet.fields : null,
      onApply(fields, image) {
        const count = Object.keys(fields).length;
        if (count) {
          Object.assign(sheet.fields, fields);
          drafts[sheet.period] = { fields: sheet.fields, version: sheet.version };
          save();
        }
        if (image) band.setReadPhoto(sheet.period, image);
        renderControls(sheet);
        feedback(photoStatus, count ? count + '개 값을 반영했습니다.' : '최신 사진을 첨부했습니다.');
      },
    });
  });
  copy.addEventListener('click', async () => {
    const sheet = active;
    const copying = copyText(preview.value);
    if (!hasValues(sheet)) {
      const copied = await copying;
      if (active === sheet) feedback(status, copied ? '빈 양식을 복사했습니다.' : '복사 문안에서 직접 복사해 주세요.', !copied);
      return;
    }
    const bandDraft = band.snapshot(preview.value);
    sheet.saving = true;
    renderControls(sheet);
    feedback(status, '월말정산을 저장하는 중입니다.');
    try {
      const { status: code, record } = await requestSales('monthly/' + sheet.period, { fields: sheet.fields, version: sheet.version });
      const copied = await copying;
      sheet.record = record;
      if (code === 409) {
        feedback(status, '다른 기기에서 이 달 정산을 저장했습니다. 서버 기록을 확인해 주세요.' +
          (copied ? ' 이 기기의 문안은 복사했습니다.' : ''), true);
      } else {
        sheet.version = serverVersion(sheet);
        delete drafts[sheet.period];
        save();
        feedback(status, copied ? '월말정산을 저장하고 문안을 복사했습니다.' : '월말정산을 저장했습니다. 밴드에서 문안을 확인해 주세요.', !copied);
        band.openPrepared(bandDraft);
      }
    } catch {
      const copied = await copying;
      feedback(status, '월말정산을 저장하지 못했습니다. 다시 시도해 주세요.' + (copied ? ' 문안은 복사했습니다.' : ''), true);
    } finally {
      sheet.saving = false;
      renderControls(sheet);
    }
  });
  return { open };
}
