import { isBlank, photoFields, photoMoney, photoValue } from './photo-fields.mjs';
import { findReceiptRows, renderReceiptRows } from './receipt-rows.mjs';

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
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, -width / 2, -height / 2, width, height);
}

// Average a small pixel block so thin receipt digits survive mobile browsers' different image filters.
function rowProbe(image, turn) {
  const canvas = document.createElement('canvas');
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const factor = Math.max(1, Math.min(3, Math.floor(longest / 960)));
  drawOriented(canvas, image, turn, 960 * factor);
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  canvas.width = canvas.height = 1;
  if (factor === 1) return pixels;
  const width = Math.floor(pixels.width / factor), height = Math.floor(pixels.height / factor);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let dy = 0; dy < factor; dy++) {
        let p = 4 * ((y * factor + dy) * pixels.width + x * factor);
        for (let dx = 0; dx < factor; dx++, p += 4) {
          sum += pixels.data[p] + 2 * pixels.data[p + 1] + pixels.data[p + 2];
        }
      }
      const at = (y * width + x) * 4;
      data[at] = data[at + 1] = data[at + 2] = sum / (4 * factor * factor);
    }
  }
  return { width, height, data };
}

function prepareImages(source) {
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
    const segments = Math.min(4, Math.ceil(length / 1200));
    for (let index = 0; index < segments; index++) {
      const start = Math.max(0, Math.floor(index * length / segments) - 110);
      const end = Math.min(length, Math.ceil((index + 1) * length / segments) + 110);
      images.push(vertical ? encode(0, start, width, end - start) : encode(start, 0, end - start, height));
    }
  }
  return images;
}

function flattenTable(source, guides) {
  const canvas = document.createElement('canvas');
  const input = source.getContext('2d').getImageData(0, 0, source.width, source.height).data;
  const width = guides.reduce((sum, row) => sum + (row[2][0] - row[0][0]), 0) / 3 * source.width;
  const heights = guides.slice(1).map((row, i) =>
    row.reduce((sum, point, column) => sum + point[1] - guides[i][column][1], 0) / 3 * source.height);
  [canvas.width, canvas.height] = size(width, (heights[0] + heights[1]) * 1.12, 3200);
  const ctx = canvas.getContext('2d', { alpha: false });
  const corrected = ctx.createImageData(canvas.width, canvas.height);
  const mix = (a, b, t) => a + (b - a) * t;
  const columns = Array.from({ length: canvas.width }, (_, x) => {
    const u = 2 * x / (canvas.width - 1), left = Math.min(1, Math.floor(u));
    return guides.map(row => [0, 1].map(axis => mix(row[left][axis], row[left + 1][axis], u - left)));
  });
  const height = heights[0] + heights[1];
  for (let y = 0; y < canvas.height; y++) {
    const row = (1.12 * y / canvas.height - 0.10) * height;
    const upper = row < heights[0] ? 0 : 1;
    const t = upper ? (row - heights[0]) / heights[1] : row / heights[0];
    for (let x = 0; x < canvas.width; x++) {
      const a = columns[x][upper], b = columns[x][upper + 1];
      const sx = Math.round(mix(a[0], b[0], t) * source.width);
      const sy = Math.round(mix(a[1], b[1], t) * source.height);
      const at = 4 * (y * canvas.width + x);
      const from = 4 * (sy * source.width + sx);
      const inside = sx >= 0 && sx < source.width && sy >= 0 && sy < source.height;
      for (let c = 0; c < 3; c++) corrected.data[at + c] = inside ? input[from + c] : 255;
      corrected.data[at + 3] = 255;
    }
  }
  ctx.putImageData(corrected, 0, 0);
  return canvas;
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
  const align = byId('photo-align');
  const hint = byId('photo-align-hint');
  const read = byId('photo-read');
  const apply = byId('photo-apply');
  const status = byId('photo-status');
  const list = byId('photo-results');
  const format = new Intl.NumberFormat('ko-KR');
  const monthlyAmounts = new Set(photoMoney);
  const undo = byId('photo-undo');
  const loupe = byId('photo-loupe');
  const missing = byId('photo-missing');
  const adjust = byId('photo-adjust');
  const inspector = byId('photo-inspector');
  const inspectRow = byId('photo-row-number');
  const sample = byId('photo-row-sample');
  function inspect(index) {
    const table = active?.table;
    if (!table) return;
    index = Math.max(1, Math.min(table.count, Math.round(index)));
    inspectRow.value = index;
    byId('photo-row-label').textContent = index + ' / ' + table.count + '행';
    const start = Math.max(0, index - 2), end = Math.min(table.count, index + 1);
    sample.width = table.canvas.width;
    sample.height = Math.min(table.canvas.height - table.header - start * table.step, (end - start) * table.step);
    const ctx = sample.getContext('2d');
    ctx.drawImage(table.canvas, 0, table.header + start * table.step, sample.width, sample.height, 0, 0, sample.width, sample.height);
    ctx.fillStyle = '#2677c7';
    ctx.fillRect(0, (index - 1 - start) * table.step, Math.max(2, sample.width / 120), table.step);
  }
  inspectRow.addEventListener('input', () => inspect(Number(inspectRow.value)));
  const cacheKey = 'italyguksi.photo-results.v2';
  let cache = new Map();
  try { cache = new Map(JSON.parse(sessionStorage.getItem(cacheKey) || '[]')); } catch {}
  let active;

  function clearResults() {
    missing.hidden = true;
    read.textContent = '사진 읽기';
    list.replaceChildren();
    list.hidden = true;
    apply.hidden = true;
    apply.textContent = '선택한 값 적용';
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
    adjust.hidden = inspector.hidden = undo.hidden = loupe.hidden = align.hidden = hint.hidden = true;
    adjust.disabled = align.disabled = false;
    delete canvas.dataset.aligning;
    sample.width = sample.height = 1;
    clearResults();
    feedback(status, '');
  }

  function open({ mode, period, values, canReplace, onApply }) {
    reset();
    const info = byId('photo-provider');
    info.textContent = '판독 서비스를 확인하는 중입니다.';
    const providerRequest = fetch('/italyguksi/sales/photo-provider').then(async response => {
      if (!response.ok) throw new Error();
      return (await response.json()).provider;
    }).catch(() => null);
    active = { mode, period, values, canReplace, onApply, turns: 0, providerRequest };
    providerRequest.then(provider => {
      if (active?.providerRequest !== providerRequest) return;
      const providerName = { openai: 'OpenAI GPT‑6.2 Sol', gemini: 'Gemini', claude: 'Claude Haiku 5.5' }[provider];
      info.textContent = providerName ? '사진 읽기를 누르면 ' + providerName + '에 전송됩니다.' : '판독 서비스 연결을 확인해 주세요.';
    });
    byId('photo-title').textContent = (mode === 'monthly' ? '월말정산' : mode === 'lunch' ? '점심매출' : '마감정산') + ' 사진 업로드';
    byId('photo-period').textContent = '입력 대상 ' + period;
    dialog.showModal();
  }

  function redraw() {
    const points = active.points;
    if (points || !active.corrected) drawOriented(canvas, active.image, active.turns, 720);
    adjust.hidden = !(active.corrected || active.editing);
    adjust.textContent = active.editing ? '보정 확인' : active.table ? '직접 맞추기' : '보정점 수정';
    inspector.hidden = !active.table;
    undo.hidden = !(points?.length || active.appliedPoints) || Boolean(active.editing);
    align.hidden = active.mode !== 'monthly';
    hint.hidden = !points && !active.corrected;
    align.textContent = points || active.corrected ? '줄 맞추기 취소' : '표 줄 맞추기';
    canvas.toggleAttribute('data-aligning', Boolean(points));
    canvas.hidden = rotate.hidden = read.hidden = false;
    read.disabled = Boolean(points);
    if (!points) {
      if (active.corrected) {
        const [width, height] = size(active.corrected.width, active.corrected.height, 720);
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(active.corrected, 0, 0, width, height);
        hint.textContent = active.table ? '품목과 수량을 ' + active.table.count + '줄로 맞췄습니다. 슬라이더로 품목과 수량이 같은 줄인지 확인하세요.' :
          '줄을 맞췄습니다. 사진 읽기를 눌러 주세요.';
        if (active.table) {
          inspectRow.max = active.table.count;
          inspect(Number(inspectRow.value) || 1);
        }
      }
      return;
    }
    const rows = ['표 위쪽 줄', '가운데 품목 한 줄', '표 아래쪽 줄'];
    const positions = ['왼쪽 끝', '수량 열', '오른쪽 끝'];
    if (active.editing) hint.textContent = '고칠 점을 끌어 옮긴 뒤 보정 확인을 누르세요.';
    else hint.textContent = (points.length + 1) + '/9 · ' + rows[Math.floor(points.length / 3)] + '의 ' + positions[points.length % 3] + '을 터치하세요.';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#006bf3';
    ctx.strokeStyle = '#006bf3';
    ctx.lineWidth = 2;
    for (let start = 0; start < points.length; start += 3) {
      ctx.beginPath();
      points.slice(start, start + 3).forEach(([x, y], index) => {
        if (index) ctx.lineTo(x * canvas.width, y * canvas.height);
        else ctx.moveTo(x * canvas.width, y * canvas.height);
      });
      ctx.stroke();
    }
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(x * canvas.width, y * canvas.height, 4, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  function resetAlignment(points = null) {
    active.points = points;
    active.table = null;
    active.editing = false;
    active.drag = null;
    active.appliedPoints = null;
    active.result = null;
    active.readKey = null;
    undo.disabled = false;
    loupe.hidden = true;
    active.corrected = active.cropSource = null;
    clearResults();
    feedback(status, '');
    redraw();
  }

  function sourceCanvas() {
    if (!active.source) {
      active.source = document.createElement('canvas');
      drawOriented(active.source, active.image, active.turns, 3200);
    }
    return active.source;
  }

  function finishManual() {
    const points = active.points;
    active.corrected = flattenTable(sourceCanvas(), [points.slice(0, 3), points.slice(3, 6), points.slice(6, 9)]);
    active.appliedPoints = points;
    active.points = null;
    active.editing = false;
    redraw();
  }

  align.addEventListener('click', async () => {
    if (active.points || active.corrected) { resetAlignment(); return; }
    const context = active;
    align.disabled = rotate.disabled = read.disabled = true;
    feedback(status, '인쇄된 행을 찾고 있습니다.');
    await new Promise(resolve => setTimeout(resolve, 0));
    if (active !== context) return;
    try {
      const sideways = active.image.naturalWidth > active.image.naturalHeight;
      const landscape = active.turns % 2 ? !sideways : sideways;
      const turns = landscape ? [(active.turns + 3) % 4, (active.turns + 1) % 4] : [active.turns];
      for (const turn of turns) {
        const layout = findReceiptRows(rowProbe(active.image, turn));
        if (!layout) continue;
        active.turns = turn;
        active.source = null;
        resetAlignment();
        active.table = renderReceiptRows(sourceCanvas(), layout);
        active.corrected = active.table.canvas;
        inspectRow.value = '1';
        redraw();
        return;
      }
    } catch {
      active.table = active.corrected = null;
    } finally {
      if (active === context) {
        align.disabled = rotate.disabled = false;
        if (!active.corrected) {
          resetAlignment([]);
          feedback(status, '행을 확실히 구분하기 어려워 직접 맞추기를 열었습니다.');
        }
      }
    }
  });
  adjust.addEventListener('click', () => {
    if (active.editing) { finishManual(); return; }
    const points = active.appliedPoints;
    resetAlignment(points ? points.map(p => [...p]) : []);
    active.editing = Boolean(points);
    redraw();
  });
  undo.addEventListener('click', () => {
    const points = active.points || active.appliedPoints;
    if (points?.length) resetAlignment(points.slice(0, -1));
  });
  function magnify(event) {
    if (!active?.points || !event.buttons) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top) * canvas.height / rect.height;
    const zoom = loupe.getContext('2d');
    zoom.fillStyle = '#fff';
    zoom.fillRect(0, 0, 200, 100);
    const original = sourceCanvas();
    const scale = original.width / canvas.width;
    zoom.drawImage(original, (x-20)*scale, (y-10)*scale, 40*scale, 20*scale, 0, 0, 200, 100);
    zoom.strokeStyle = '#006bf3';
    zoom.strokeRect(97, 47, 6, 6);
    loupe.classList.toggle('lower', event.clientY < innerHeight / 2);
    loupe.hidden = false;
  }
  function pointAt(event) {
    const rect = canvas.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (event.clientX-rect.left)/rect.width)), Math.max(0, Math.min(1, (event.clientY-rect.top)/rect.height))];
  }
  function validPoint(points, index, point) {
    const left = index % 3 && points[index-1], right = index % 3 < 2 && points[index+1];
    const above = points[index-3], below = points[index+3];
    return (!left || point[0] > left[0]+.012) && (!right || point[0] < right[0]-.012) &&
      (!above || point[1] > above[1]+.015) && (!below || point[1] < below[1]-.015);
  }
  canvas.addEventListener('pointerdown', event => {
    if (!active?.points || !event.isPrimary) return;
    const points = active.points, at = pointAt(event), rect = canvas.getBoundingClientRect();
    const distances = points.map(([x,y]) => Math.hypot((x-at[0])*rect.width,(y-at[1])*rect.height));
    const nearest = distances.indexOf(Math.min(...distances));
    const index = nearest >= 0 && distances[nearest] <= 13 ? nearest : points.length;
    if (active.editing && index === points.length) return;
    if (index >= 9) return;
    canvas.setPointerCapture(event.pointerId);
    active.drag = { index, pointer: event.pointerId, before: points[index] };
    magnify(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (active?.drag?.pointer !== event.pointerId) return;
    const i = active.drag.index, point = pointAt(event);
    if (i < active.points.length && validPoint(active.points,i,point)) {
      active.points[i] = point;
      redraw();
    }
    magnify(event);
  });
  canvas.addEventListener('pointercancel', () => {
    if (active?.drag?.before) active.points[active.drag.index] = active.drag.before;
    if (active) { active.drag = null; if (active.points) redraw(); }
    loupe.hidden = true;
  });
  canvas.addEventListener('pointerup', event => {
    const drag = active?.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    active.drag = null;
    loupe.hidden = true;
    const point = pointAt(event), points = active.points;
    if (!validPoint(points,drag.index,point)) {
      if (drag.before) points[drag.index] = drag.before;
      feedback(status, '점이 다른 줄이나 열을 넘었습니다. 위치를 다시 선택하세요.');
      redraw();
      return;
    }
    points[drag.index] = point;
    feedback(status, '');
    if (points.length === 9 && !active.editing) finishManual();
    else redraw();
  });
  canvas.addEventListener('click', event => {
    if (!active?.table) return;
    const y = pointAt(event)[1] * active.corrected.height;
    inspect(1 + Math.floor((y - active.table.header) / active.table.step));
  });

  file.addEventListener('change', async () => {
    if (!active) return;
    active.controller?.abort();
    const context = active = { ...active, source: null, table: null, editing: false, drag: null, points: null, appliedPoints: null, result: null, readKey: null, corrected: null, cropSource: null, image: null, sourceFile: null, turns: 0, controller: null };
    const selected = file.files[0];
    clearResults();
    canvas.hidden = rotate.hidden = read.hidden = true;
    inspector.hidden = adjust.hidden = undo.hidden = loupe.hidden = align.hidden = hint.hidden = true;
    adjust.disabled = read.disabled = rotate.disabled = align.disabled = false;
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
    active.source = null;
    active.turns = (active.turns + 3) % 4;
    resetAlignment();
  });

  const textValue = value => isBlank(value) ? '' : String(value).trim();
  const display = (value, type) => type === 'text' ? value : format.format(Number(value));

  function showResults(context, { period, fields, evidence = {} }) {
    clearResults();
    context.result = { period, fields, evidence };
    read.textContent = '다시 판독';
    if (!matchesPeriod(period, context.period)) {
      feedback(status, '사진에 표시된 기간(' + period + ')이 입력 대상(' + context.period + ')과 다릅니다.', true);
      return;
    }
    const current = context.values();
    if (!current) return;
    if (context.mode === 'monthly') {
      const menu = photoFields.monthly.filter(([key]) => !monthlyAmounts.has(key));
      const absent = menu.filter(([key]) => photoValue(fields?.[key]) === null);
      missing.querySelector('summary').textContent = '메뉴 ' + (menu.length - absent.length) + '/' + menu.length + '개 판독' +
        (absent.length ? ' · 확인할 ' + absent.length + '개' : '');
      missing.querySelector('p').textContent = absent.map(([, label]) => label).join(', ') || '모든 메뉴 수량을 읽었습니다.';
      missing.open = false;
      missing.hidden = false;
    }
    const rows = [];
    context.proposed = new Map();
    const spicy = 'pasta-jangjorim-spicy', mild = 'pasta-jangjorim-mild';
    const swapped = !isBlank(current[spicy]) && !isBlank(current[mild]) && current[spicy] !== current[mild] &&
      fields?.[spicy] === String(current[mild]) && fields?.[mild] === String(current[spicy]);
    let unchanged = 0;
    let protectedCount = 0;
    let fills = 0;
    let changes = 0;
    let reviewRequired = false;
    for (const [key, label, type] of photoFields[context.mode]) {
      const value = photoValue(fields?.[key], type);
      if (value === null) continue;
      const before = textValue(current[key]);
      const previous = photoValue(before, type);
      if (previous !== null && (type === 'text' ? previous === value : Number(previous) === Number(value))) {
        unchanged++;
        continue;
      }
      if (context.canReplace && !context.canReplace(key)) {
        protectedCount++;
        continue;
      }
      context.proposed.set(key, { before, value });
      if (before) changes++;
      else fills++;
      const row = element('label', 'photo-row');
      const checked = element('input');
      checked.type = 'checkbox';
      const isSpiceOption = key === spicy || key === mild;
      const isMonthlyQuantity = context.mode === 'monthly' && !monthlyAmounts.has(key);
      checked.checked = !before && !isMonthlyQuantity;
      reviewRequired ||= isMonthlyQuantity;
      checked.value = key;
      const comparison = element('span', 'photo-comparison');
      if (before) comparison.append(element('small', '', '기존 ' + (previous === null ? before : display(previous, type))));
      comparison.append(element('strong', '', (before ? '새 값 ' : '') + display(value, type)));
      const details = element('span', 'photo-evidence');
      if (isSpiceOption) details.append(element('small', '', swapped
        ? '두 옵션의 수량이 서로 바뀌었습니다. 원본 확인 필요' : '영수증의 맵기와 수량을 확인한 뒤 선택하세요.'));
      const source = evidence[key];
      if (source?.label) details.append(element('small', '', '읽은 원문 · ' + source.label));
      if (source?.box) {
        const [top, left, bottom, right] = source.box;
        if (!context.cropSource) {
          context.cropSource = context.corrected || document.createElement('canvas');
          if (!context.corrected) drawOriented(context.cropSource, context.image, context.turns, 3200);
        }
        const sourceCanvas = context.cropSource;
        const crop = element('canvas', 'photo-row-crop');
        const w = (right - left) * sourceCanvas.width / 1000, h = (bottom - top) * sourceCanvas.height / 1000;
        [crop.width, crop.height] = size(w, h, 850);
        crop.getContext('2d').drawImage(sourceCanvas, left * sourceCanvas.width / 1000, top * sourceCanvas.height / 1000, w, h, 0, 0, crop.width, crop.height);
        crop.setAttribute('aria-label', '영수증 원본 행');
        details.append(crop);
      }
      row.append(checked, element('span', '', label), comparison);
      if (details.childElementCount) row.append(details);
      rows.push(row);
    }
    if (!rows.length) {
      if (unchanged || protectedCount) {
        apply.hidden = apply.disabled = false;
        apply.textContent = '사진만 첨부';
        feedback(status, unchanged ? '사진의 값이 현재 입력값과 같습니다. 사진만 첨부할 수 있습니다.' : '사진만 첨부할 수 있습니다.');
      } else {
        feedback(status, '입력할 값을 찾지 못했습니다. 글자가 선명한 사진으로 다시 시도해 주세요.', true);
      }
      return;
    }
    list.replaceChildren(...rows);
    list.hidden = apply.hidden = false;
    apply.disabled = !list.querySelector('input:checked');
    feedback(status, [fills && '빈칸 ' + fills + '개', changes && '변경 ' + changes + '개', unchanged && '같은 값 ' + unchanged + '개',
      protectedCount && '저장·계산된 값 ' + protectedCount + '개 제외'].filter(Boolean).join(' · ') +
      (reviewRequired ? '. 영수증과 대조한 메뉴 수량을 선택해 주세요.' : changes ? '. 교체할 값을 선택해 주세요.' : '. 확인 후 적용하세요.'));
  }

  read.addEventListener('click', async () => {
    const context = active;
    if (!context?.image) return;
    const controller = context.controller = new AbortController();
    const force = context.result != null;
    read.disabled = adjust.disabled = undo.disabled = rotate.disabled = align.disabled = true;
    apply.disabled = true;
    feedback(status, '사진을 읽고 있습니다.');
    try {
      const provider = await context.providerRequest;
      if (active !== context) return;
      if (!provider) throw new Error('Photo service unavailable');
      const source = context.corrected || document.createElement('canvas');
      if (!context.corrected) drawOriented(source, context.image, context.turns, 3200);
      const images = prepareImages(source);
      if (!context.readKey) {
        const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(images)));
        context.readKey = [provider, context.mode, ...new Uint8Array(bytes)].join(':');
      }
      if (active !== context) return;
      if (!force && cache.has(context.readKey)) {
        showResults(context, cache.get(context.readKey));
        return;
      }
      const response = await fetch('/italyguksi/sales/photo/' + context.mode, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ provider, images }),
      });
      if (active !== context) return;
      if (response.status === 401) {
        location.assign('/italyguksi/');
        return;
      }
      if (response.status === 409) {
        feedback(status, '판독 서비스가 변경됐습니다. 창을 닫고 사진을 다시 선택해 주세요.', true);
        return;
      }
      if (response.status === 429) {
        const { reason } = await response.json().catch(() => ({}));
        if (active !== context) return;
        const messages = {
          openai_credit: '사용 가능한 OpenAI API 크레딧이 없습니다. OpenAI 결제 설정을 확인해 주세요.',
          openai_quota: 'OpenAI API 결제 또는 사용 한도를 확인해 주세요.',
          openai_rate: 'OpenAI 요청이 몰렸습니다. 잠시 후 사진 읽기를 다시 눌러 주세요.',
        };
        const message = messages[reason] || 'OpenAI가 요청을 제한했습니다. 잠시 후 다시 시도해 주세요.';
        feedback(status, message, true);
        return;
      }
      if (!response.ok) throw new Error('Photo read failed');
      const result = await response.json();
      cache.set(context.readKey, result);
      if (cache.size > 8) cache.delete(cache.keys().next().value);
      try { sessionStorage.setItem(cacheKey, JSON.stringify([...cache])); } catch {}
      if (active === context) showResults(context, result);
    } catch {
      if (active === context) feedback(status, '사진을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.', true);
    } finally {
      if (active === context) {
        context.controller = null;
        read.disabled = adjust.disabled = undo.disabled = rotate.disabled = align.disabled = false;
        if (!apply.hidden) apply.disabled = context.proposed?.size > 0 && !list.querySelector('input:checked');
      }
    }
  });

  list.addEventListener('change', () => {
    apply.disabled = !list.querySelector('input:checked');
  });
  apply.addEventListener('click', async () => {
    const current = active.values();
    if (!current) {
      dialog.close();
      return;
    }
    const selected = [...list.querySelectorAll('input:checked')].map(input => input.value);
    if (selected.some(key => active.proposed.get(key).before !== textValue(current[key]) ||
        (active.canReplace && !active.canReplace(key)))) {
      showResults(active, active.result);
      feedback(status, '입력값이 바뀌었습니다. 새 변경 내용을 확인하고 다시 적용해 주세요.', true);
      return;
    }
    if (selected.length && !active.result?.period && !window.confirm('사진에서 기간을 읽지 못했습니다. ' + active.period + ' 정산에 적용할까요?')) return;
    const fields = Object.fromEntries(selected.map(key => [key, active.proposed.get(key).value]));
    const context = active;
    apply.disabled = true;
    try {
      await context.onApply(fields, context.sourceFile);
      if (active === context) dialog.close();
    } catch {
      if (active === context) {
        feedback(status, '기기에 사진을 첨부하지 못했습니다. 사진을 다시 선택해 주세요.', true);
        apply.disabled = false;
      }
    }
  });
  byId('photo-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!dialog.open) reset();
  });
  return { open };
}
