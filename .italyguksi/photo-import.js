import { isBlank, photoFields, photoMoney, photoValue } from './photo-fields.mjs';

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
  const monthlyAmounts = new Set(photoMoney);
  let active;

  function clearResults() {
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
      const providerName = { openai: 'OpenAI GPT‑6.2 Sol', gemini: 'Gemini', claude: 'Claude Sonnet 5.5' }[provider];
      info.textContent = providerName ? '사진 읽기를 누르면 ' + providerName + '에 전송됩니다.' : '판독 서비스 연결을 확인해 주세요.';
    });
    byId('photo-title').textContent = (mode === 'monthly' ? '월말정산' : mode === 'lunch' ? '점심매출' : '마감정산') + ' 사진 업로드';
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
    const context = active = { ...active, cropSource: null, image: null, sourceFile: null, turns: 0, controller: null };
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
    active.cropSource = null;
    clearResults();
    feedback(status, '');
    redraw();
  });

  const textValue = value => isBlank(value) ? '' : String(value).trim();
  const display = (value, type) => type === 'text' ? value : format.format(Number(value));

  function showResults(context, { period, fields, evidence = {} }) {
    clearResults();
    if (!matchesPeriod(period, context.period)) {
      feedback(status, '사진에 표시된 기간(' + period + ')이 입력 대상(' + context.period + ')과 다릅니다.', true);
      return;
    }
    const current = context.values();
    if (!current) return;
    context.result = { period, fields, evidence };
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
      if (isSpiceOption) comparison.append(element('small', '', swapped
        ? '두 옵션의 수량이 서로 바뀌었습니다. 원본 확인 필요' : '영수증의 맵기와 수량을 확인한 뒤 선택하세요.'));
      const source = evidence[key];
      if (source?.label) comparison.append(element('small', '', '읽은 원문 · ' + source.label));
      if (source?.box) {
        const [top, left, bottom, right] = source.box;
        if (!context.cropSource) {
          context.cropSource = document.createElement('canvas');
          drawOriented(context.cropSource, context.image, context.turns, 3200);
        }
        const sourceCanvas = context.cropSource;
        const crop = element('canvas', 'photo-row-crop');
        const w = (right - left) * sourceCanvas.width / 1000, h = (bottom - top) * sourceCanvas.height / 1000;
        [crop.width, crop.height] = size(w, h, 850);
        crop.getContext('2d').drawImage(sourceCanvas, left * sourceCanvas.width / 1000, top * sourceCanvas.height / 1000, w, h, 0, 0, crop.width, crop.height);
        crop.setAttribute('aria-label', '영수증 원본 행');
        comparison.append(crop);
      }
      row.append(checked, element('span', '', label), comparison);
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
    read.disabled = rotate.disabled = true;
    clearResults();
    feedback(status, '사진을 읽고 있습니다.');
    try {
      const provider = await context.providerRequest;
      if (active !== context) return;
      if (!provider) throw new Error('Photo service unavailable');
      const response = await fetch('/italyguksi/sales/photo/' + context.mode, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ provider, images: prepareImages(context.image, context.turns) }),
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
    if (selected.some(key => active.proposed.get(key).before !== textValue(current[key]) ||
        (active.canReplace && !active.canReplace(key)))) {
      showResults(active, active.result);
      feedback(status, '입력값이 바뀌었습니다. 새 변경 내용을 확인하고 다시 적용해 주세요.', true);
      return;
    }
    const fields = Object.fromEntries(selected.map(key => [key, active.proposed.get(key).value]));
    active.onApply(fields, active.sourceFile);
    dialog.close();
  });
  byId('photo-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!dialog.open) reset();
  });
  return { open };
}
