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
}
