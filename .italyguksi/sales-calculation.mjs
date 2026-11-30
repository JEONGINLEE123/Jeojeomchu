export function amount(value) {
  const text = String(value ?? '');
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : null;
}

// Each equation lists its total first, followed by its parts.
export function calculateAmounts(fields, equations) {
  const values = { ...fields };
  let changed;
  do {
    const candidates = new Map();
    for (const keys of equations) {
      const numbers = keys.map(key => amount(values[key]));
      const missing = numbers.indexOf(null);
      if (missing < 0 || missing !== numbers.lastIndexOf(null)) continue;
      const balance = numbers.reduce((total, number, index) => total + (index ? -number : number), 0);
      const result = missing ? balance : -balance;
      if (result < 0 || !Number.isSafeInteger(result)) continue;
      const key = keys[missing];
      candidates.set(key, candidates.has(key) && candidates.get(key) !== result ? null : result);
    }
    changed = false;
    for (const [key, result] of candidates) {
      if (result === null) continue;
      values[key] = String(result);
      changed = true;
    }
  } while (changed);
  return values;
}

export function calculatePayments(fields, easyPay = 'easyPay') {
  return calculateAmounts(fields, [
    ['gross', 'net', 'discount'],
    ['net', 'card', 'cash', easyPay],
  ]);
}

const numberFormat = new Intl.NumberFormat('ko-KR');

export function showCalculatedAmount(input, entered, calculated) {
  const value = amount(entered) === null ? amount(calculated) : null;
  input.placeholder = value === null ? '' : numberFormat.format(value);
  input.toggleAttribute('data-calculated', value !== null);
  const label = input.labels?.[0];
  if (label) label.toggleAttribute('data-auto-label', value !== null);
}

export function paymentWarning(values, easyPay = 'easyPay') {
  const messages = [];
  for (const [total, parts, label] of [['net', ['card', 'cash', easyPay], '순매출과 결제 합계'], ['gross', ['net', 'discount'], '총매출과 순매출·할인 합계']]) {
    const numbers = [total, ...parts].map(key => amount(values[key]));
    if (numbers.includes(null)) continue;
    const difference = numbers[0] - numbers.slice(1).reduce((sum, n) => sum + n, 0);
    if (difference) messages.push(label + ' 차액 ' + numberFormat.format(difference) + '원');
  }
  return messages.join(' · ');
}

export function accumulatedSales(fields) {
  const yesterday = amount(fields.yesterdaySales);
  const today = amount(dailySales(fields));
  return yesterday !== null && today !== null ? yesterday + today : null;
}

export function carryClosingTemplate(day, draft, previous) {
  const source = previous.closing.draft;
  const fields = { ...draft.fields };
  for (const key of ['complaints', 'soldOut', 'broken', 'notes', 'staff', 'crew']) {
    if (!Object.hasOwn(fields, key) && source.fields[key]?.trim()) fields[key] = source.fields[key];
  }
  let carry = draft.carry;
  const sameMonth = day.slice(0, 7) === previous.date.slice(0, 7);
  if (sameMonth && !Object.hasOwn(fields, 'yesterdaySales') && amount(fields.accumulated) === null) {
    const value = accumulatedSales(source.fields) ?? amount(source.fields.accumulated);
    if (value !== null) {
      fields.yesterdaySales = String(value);
      carry = { date: previous.date, accumulated: fields.yesterdaySales };
    }
  }
  const entries = draft.entries.length || draft.templateDate
    ? draft.entries
    : [...new Set((source.entries ?? []).map(entry => entry.name?.trim()).filter(Boolean))].map(name => ({ name }));
  return { ...draft, fields, entries, carry, templateDate: previous.date };
}

export function dinnerDifference(fields) {
  const today = amount(fields.todaySales);
  const lunch = amount(fields.lunchSales);
  return today !== null && lunch !== null ? today - lunch : null;
}

export function dailySales(fields) {
  const difference = dinnerDifference(fields);
  if (difference !== null && difference < 0) return '';
  return calculateAmounts(fields, [['todaySales', 'lunchSales', 'dinnerSales']]).todaySales ?? '';
}


export function wholeNumberInput(raw) {
  const text = raw.normalize('NFKC').trim();
  if (!/^(?:\d*|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
  const digits = text.replaceAll(',', '');
  return digits.length <= 12 ? digits : null;
}
