// Identify totals by their printed label and section, so free-form notes stay in place.
function amountLine(line, edited) {
  const total = /^(\s*\()([\d,]*)(\)\s*)$/.exec(line);
  if (total) return { label: '누적매출', prefix: total[1], value: total[2], suffix: total[3] };
  const withNote = edited && /^(\s*(?:[•-]\s*)?([^:]+?)\s*:\s*)([\d,]+)((?:원|\s|\().*)$/.exec(line);
  const match = withNote || /^(\s*(?:[•-]\s*)?([^:]+?)\s*:\s*)([\d,]*)(\s*(?:원)?\s*)$/.exec(line);
  return match && { label: match[2].replace(/\s/g, ''), prefix: match[1], value: match[3], suffix: match[4] };
}

export function reconcileReport(text, baseline, generated, useForm = false) {
  function linesOf(value, edited = false) {
    let section = '';
    return value.split('\n').map(line => {
      if (/^■/.test(line)) section = line.trim();
      const parsed = amountLine(line, edited);
      return { line, parsed, key: parsed && section + '/' + parsed.label };
    });
  }
  const values = value => new Map(linesOf(value).filter(row => row.key).map(row => [row.key, row.parsed.value]));
  const old = values(baseline);
  const next = values(generated);
  const conflicts = [];
  const clean = value => value?.replaceAll(',', '');
  const output = linesOf(text, true).map(({ line, key, parsed }) => {
    if (!key || !next.has(key)) return line;
    const value = next.get(key);
    if (clean(parsed.value) === clean(value)) return line;
    if (clean(parsed.value) !== clean(old.get(key))) {
      if (!value) return line;
      conflicts.push(parsed.label + ' · 문안 ' + (parsed.value || '빈칸') + ' / 입력 ' + value);
      if (!useForm) return line;
    }
    return parsed.prefix + value + parsed.suffix;
  });
  return { text: output.join('\n'), conflicts };
}
