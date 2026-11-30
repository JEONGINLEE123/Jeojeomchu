export function isOrderQuantity(value) {
  const text = (value || '').normalize('NFKC').trim();
  return Boolean(text) && !/^[+-]?0+(?:\.0+)?\s*[\p{L}]*$/u.test(text);
}
