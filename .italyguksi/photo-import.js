import { isBlank, photoFields, photoValue } from './photo-fields.mjs';

function size(width, height, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

function drawOriented(canvas, image, turns, maxSide) {
  const [width, height] = size(image.naturalWidth, image.naturalHeight, maxSide);
  const swapped = turns % 2 !== 0;
  canvas.width = swapped ? height : width;
  canvas.height = swapped ? width : height;
  const context = canvas.getContext('2d', { alpha: false });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(turns * Math.PI / 2);
  context.drawImage(image, -width / 2, -height / 2, width, height);
}

function prepareImages(image, turns) {
  const source = document.createElement('canvas');
  drawOriented(source, image, turns, 3200);
  const [width, height] = [source.width, source.height];
  const tile = document.createElement('canvas');
  const encode = (x, y, cropWidth, cropHeight) => {
    [tile.width, tile.height] = size(cropWidth, cropHeight, 1568);
    tile.getContext('2d', { alpha: false }).drawImage(source, x, y, cropWidth, cropHeight, 0, 0, tile.width, tile.height);
    const data = tile.toDataURL('image/jpeg', 0.88).split(',')[1];
    return data.length <= 1_200_000 ? data : tile.toDataURL('image/jpeg', 0.74).split(',')[1];
  };
  const images = [encode(0, 0, width, height)];
  const vertical = height >= width;
  const length = vertical ? height : width;
  if (length > 1800) {
    const segments = Math.ceil(length / 1200);
    for (let index = 0; index < segments; index++) {
      const start = Math.max(0, Math.floor(index * length / segments) - 110);
      const end = Math.min(length, Math.ceil((index + 1) * length / segments) + 110);
      images.push(vertical ? encode(0, start, width, end - start) : encode(start, 0, end - start, height));
    }
  }
  return images;
}

function matchesPeriod(source, selected) {
  if (!source) return true;
  if (source.length === 10 && selected.length === 7) return false;
  if (source.length === 7 && selected.length === 10) return false;
  if (source.length === 5 && selected.length === 7) return false;
  if (source.length === 2) return selected.length === 7 && selected.endsWith(source);
  if (source.length === 5) return selected.endsWith(source);
  return source === selected;
}

export function initClosingPhoto({ byId, element, feedback }) {
  const dialog = byId('closing-photo');
  const file = byId('photo-file');
  const canvas = byId('photo-preview');
  const rotate = byId('photo-rotate');
  const read = byId('photo-read');
  const apply = byId('photo-apply');
  const status = byId('photo-status');
  const list = byId('photo-results');
  const format = new Intl.NumberFormat('ko-KR');
  let active;

  function clearResults() {
    list.replaceChildren();
    list.hidden = true;
    apply.hidden = true;
  }

  function reset() {
    active?.controller?.abort();
    active = null;
    file.value = '';
    canvas.hidden = true;
    canvas.width = canvas.height = 1;
    read.hidden = true;
    read.disabled = false;
    rotate.hidden = true;
    rotate.disabled = false;
    clearResults();
    feedback(status, '');
  }

  function open({ mode, period, values, onApply }) {
    reset();
    active = { mode, period, values, onApply, turns: 0 };
    byId('photo-title').textContent = (mode === 'monthly' ? '월말정산' : '마감정산') + ' 사진 업로드';
    byId('photo-period').textContent = '입력 대상 ' + period;
    dialog.showModal();
  }

  function redraw() {
    drawOriented(canvas, active.image, active.turns, 720);
    canvas.hidden = rotate.hidden = read.hidden = false;
  }

  file.addEventListener('change', async () => {
    if (!active) return;
    active.controller?.abort();
    const context = active = { ...active, image: null, sourceFile: null, turns: 0, controller: null };
    const selected = file.files[0];
    clearResults();
    canvas.hidden = rotate.hidden = read.hidden = true;
    read.disabled = rotate.disabled = false;
    feedback(status, '');
    if (!selected) return;
    if (selected.size > 30 * 1024 * 1024) {
      feedback(status, '30MB 이하 사진을 선택해 주세요.', true);
      return;
    }
    const url = URL.createObjectURL(selected);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      if (active !== context) return;
      context.image = image;
      context.sourceFile = selected;
      redraw();
    } catch {
      if (active === context) feedback(status, '사진을 열지 못했습니다. JPG나 PNG 파일로 다시 선택해 주세요.', true);
    } finally {
      URL.revokeObjectURL(url);
    }
  });

  rotate.addEventListener('click', () => {
    active.turns = (active.turns + 3) % 4;
    clearResults();
    feedback(status, '');
    redraw();
  });

  function showResults(context, { period, fields }) {
    if (!matchesPeriod(period, context.period)) {
      feedback(status, '사진에 표시된 기간(' + period + ')이 입력 대상(' + context.period + ')과 다릅니다.', true);
      return;
    }
    const current = context.values();
    if (!current) return;
    const rows = [];
    context.proposed = {};
    let skipped = 0;
    for (const [key, label, type] of photoFields[context.mode]) {
      const value = photoValue(fields?.[key], type);
      if (value === null) continue;
      if (!isBlank(current[key])) {
        skipped++;
        continue;
      }
      context.proposed[key] = value;
      const row = element('label', 'photo-row');
      const checked = element('input');
      checked.type = 'checkbox';
      checked.checked = true;
      checked.value = key;
      row.append(checked, element('span', '', label), element('strong', '', type === 'text' ? value : format.format(Number(value))));
      rows.push(row);
    }
    if (!rows.length) {
      feedback(status, skipped ? '읽은 값은 이미 입력되어 있습니다.' : '채울 수 있는 값을 찾지 못했습니다. 글자가 선명한 사진으로 다시 시도해 주세요.', !skipped);
      return;
    }
    list.replaceChildren(...rows);
    list.hidden = apply.hidden = false;
    apply.disabled = false;
    feedback(status, rows.length + '개 값을 읽었습니다. 확인하고 빈칸에 적용하세요.' + (skipped ? ' 입력된 ' + skipped + '개는 건너뛰었습니다.' : ''));
  }

  read.addEventListener('click', async () => {
    const context = active;
    if (!context?.image) return;
    const controller = context.controller = new AbortController();
    read.disabled = rotate.disabled = true;
    clearResults();
    feedback(status, '사진을 읽고 있습니다.');
    try {
      const response = await fetch('/italyguksi/sales/photo/' + context.mode, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ images: prepareImages(context.image, context.turns) }),
      });
      if (active !== context) return;
      if (response.status === 401) {
        location.assign('/italyguksi/');
        return;
      }
      if (!response.ok) throw new Error('Photo read failed');
      const result = await response.json();
      if (active === context) showResults(context, result);
    } catch {
      if (active === context) feedback(status, '사진을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.', true);
    } finally {
      if (active === context) {
        context.controller = null;
        read.disabled = rotate.disabled = false;
      }
    }
  });

  list.addEventListener('change', () => {
    apply.disabled = !list.querySelector('input:checked');
  });
  apply.addEventListener('click', () => {
    const current = active.values();
    if (!current) {
      dialog.close();
      return;
    }
    const selected = [...list.querySelectorAll('input:checked')].map(input => input.value);
    const fields = Object.fromEntries(selected.filter(key => isBlank(current[key])).map(key => [key, active.proposed[key]]));
    if (!Object.keys(fields).length) {
      feedback(status, '선택한 칸에 이미 값이 들어 있습니다.');
      return;
    }
    active.onApply(fields, active.sourceFile);
    dialog.close();
  });
  byId('photo-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!dialog.open) reset();
  });
  return { open };
}
