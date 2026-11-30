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

export function carryClosingTemplate(day, draft, previous, checkedNotes = []) {
  const source = previous.closing.draft;
  const fields = { ...draft.fields };
  const workLogReview = { ...draft.workLogReview };
  for (const key of ['staff', 'crew', ...checkedNotes.filter(key => key === 'soldOut' || key === 'notes')]) {
    if (Object.hasOwn(fields, key) || !source.fields[key]?.trim()) continue;
    fields[key] = source.fields[key];
    if (key === 'staff' || key === 'crew') workLogReview[key] = fields[key].split('\n').filter(line => line.trim());
  }
  let carry = draft.carry;
  const sameMonth = day.slice(0, 7) === previous.date.slice(0, 7);
  if (sameMonth && !Object.hasOwn(fields, 'yesterdaySales') && amount(fields.accumulated) === null) {
    const value = closingAccumulated(source.fields);
    if (value !== null) {
      fields.yesterdaySales = String(value);
      carry = { date: previous.date, accumulated: fields.yesterdaySales };
    }
  }
  const entries = draft.entries.length || draft.templateDate
    ? draft.entries
    : [...new Set((source.entries ?? []).map(entry => entry.name?.trim()).filter(Boolean))].map(name => ({ name }));
  return { ...draft, fields, entries, carry, workLogReview, templateDate: previous.date };
}

function enteredNet(fields) {
  return amount(fields.todaySales) ?? amount(fields.net);
}

export function dailySales(fields) {
  const lunch = amount(fields.lunchSales);
  const shifts = calculateAmounts(fields, [['todaySales', 'lunchSales', 'dinnerSales']]);
  const today = enteredNet(fields) ?? amount(shifts.todaySales) ?? amount(calculatePayments(fields).net);
  return today === null || (lunch !== null && today < lunch) ? '' : String(today);
}

export function dinnerDifference(fields) {
  const today = enteredNet(fields) ?? amount(dailySales(fields));
  const lunch = amount(fields.lunchSales);
  return today !== null && lunch !== null ? today - lunch : null;
}

export function closingPayments(fields) {
  const sales = dailySales(fields);
  const settlement = { ...fields, net: sales };
  const detail = ['draw', 'prepaid', 'service', 'otherDiscount'].map(key => amount(fields[key])).filter(value => value !== null);
  if (amount(fields.discount) === null && detail.length) {
    settlement.discount = String(detail.reduce((total, value) => total + value, 0));
  }
  return calculatePayments(settlement);
}

export function closingAccumulated(fields) {
  return accumulatedSales(fields) ?? amount(fields.accumulated);
}

export function closingBalanceWarning(fields, payments = closingPayments(fields)) {
  const today = amount(fields.todaySales), legacy = amount(fields.net);
  if (today !== null && legacy !== null && today !== legacy) return '오늘 순매출이 기존 순매출과 다릅니다. 오늘 순매출 칸을 확인해 주세요.';
  const warning = paymentWarning(payments);
  if (warning) return warning;
  const net = amount(payments.net);
  const known = ['card', 'cash', 'easyPay'].reduce((total, key) => total + (amount(payments[key]) ?? 0), 0);
  return net !== null && known > net ? '결제 합계가 순매출보다 ' + numberFormat.format(known - net) + '원 많습니다.' : '';
}

export function closingIssue(fields) {
  if ((dinnerDifference(fields) ?? 0) < 0) return '오늘 순매출이 점심매출보다 작습니다.';
  if (amount(dailySales(fields)) === null) return '오늘 순매출을 입력해 주세요. 매출이 없는 날은 0을 입력하세요.';
  return closingBalanceWarning(fields) ||
    (closingAccumulated(fields) === null ? '이전 누적매출을 확인해 주세요. 이번 달 첫 영업이면 0을 입력하세요.' : '');
}

export function wholeNumberInput(raw) {
  const text = raw.normalize('NFKC').trim();
  if (!/^(?:\d*|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
  const digits = text.replaceAll(',', '');
  return digits.length <= 12 ? digits : null;
}
