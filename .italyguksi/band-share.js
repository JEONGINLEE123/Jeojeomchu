function bandUrl(text, mobile) {
  const url = new URL(mobile ? 'bandapp://create/post' : 'https://band.us/plugin/share');
  url.searchParams.set(mobile ? 'text' : 'body', text);
  url.searchParams.set('route', location.hostname);
  return url.href.replaceAll('+', '%20');
}

function onMobile() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function openBandText(text) {
  const mobile = onMobile();
  const link = document.createElement('a');
  link.href = bandUrl(text, mobile);
  if (!mobile) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  document.body.append(link);
  link.click();
  link.remove();
}

function sameFile(a, b) {
  return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
}

export function initBandShare({ root, element, feedback, getScope, getText }) {
  const attachments = new Map();
  const readPhotos = new Map();
  const empty = [];
  const filesFor = scope => attachments.get(scope) || empty;
  let prepared;
  let fallbackTimer;

  const choose = element('button', 'quiet', '사진 첨부');
  choose.type = 'button';
  const picker = element('input');
  picker.type = 'file';
  picker.accept = 'image/*';
  picker.multiple = true;
  picker.hidden = true;
  const files = element('ul', 'band-files');
  files.setAttribute('aria-label', '밴드에 첨부할 사진');
  const next = element('div', 'section-actions band-next');
  const open = element('button', 'quiet', '밴드 열기');
  open.type = 'button';
  const direct = element('a', 'quiet', '문안만 앱으로 열기');
  const web = element('a', 'quiet', '웹 밴드 열기');
  web.target = '_blank';
  web.rel = 'noopener noreferrer';
  const status = element('p', 'feedback');
  status.setAttribute('role', 'status');
  next.append(open, direct, web);
  next.hidden = true;
  root.append(choose, picker, files, status, next);

  function clearPrepared() {
    clearTimeout(fallbackTimer);
    direct.hidden = web.hidden = true;
    prepared = null;
    next.hidden = true;
    direct.removeAttribute('href');
    web.removeAttribute('href');
    feedback(status, '');
  }

  function refresh() {
    const scope = getScope();
    root.hidden = !scope;
    if (prepared && (prepared.scope !== scope || prepared.text !== getText())) clearPrepared();
    const selected = filesFor(scope);
    files.hidden = !selected.length;
    files.replaceChildren(...selected.map(file => {
      const row = element('li');
      const remove = element('button', 'quiet', '삭제');
      remove.type = 'button';
      remove.setAttribute('aria-label', file.name + ' 첨부 삭제');
      remove.addEventListener('click', () => {
        attachments.set(scope, selected.filter(item => item !== file));
        if (readPhotos.get(scope) === file) readPhotos.delete(scope);
        clearPrepared();
        refresh();
      });
      row.append(element('span', '', file.name), remove);
      return row;
    }));
  }

  function addPhotos(scope, incoming) {
    if (!scope) return;
    const selected = filesFor(scope);
    const combined = [...selected];
    for (const file of incoming) {
      if ((file.type.startsWith('image/') || /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(file.name)) &&
          !combined.some(item => sameFile(item, file))) combined.push(file);
    }
    attachments.set(scope, combined);
    if (scope === getScope()) {
      clearPrepared();
      refresh();
    }
  }

  function setReadPhoto(scope, file) {
    const prior = readPhotos.get(scope);
    if (prior) attachments.set(scope, filesFor(scope).filter(item => item !== prior));
    if (filesFor(scope).some(item => sameFile(item, file))) readPhotos.delete(scope);
    else readPhotos.set(scope, file);
    addPhotos(scope, [file]);
  }

  function snapshot(text) {
    const scope = getScope();
    clearPrepared();
    return { scope, text, files: filesFor(scope) };
  }

  const isCurrent = draft => draft.scope && draft.scope === getScope() && draft.text === getText() && draft.files === filesFor(draft.scope);
  const sharesPhotos = draft => draft.files.length && navigator.share && navigator.canShare?.({ files: draft.files });

  function launch(draft) {
    if (prepared !== draft || !isCurrent(draft)) return;
    function alternatives() {
      if (prepared !== draft || document.hidden) return;
      direct.hidden = !onMobile() || !sharesPhotos(draft);
      web.hidden = false;
    }
    if (sharesPhotos(draft)) {
      feedback(status, '공유 메뉴에서 밴드를 선택하세요.');
      navigator.share({ text: draft.text, files: draft.files }).catch(error => {
        if (prepared !== draft) return;
        if (error.name !== 'AbortError') alternatives();
        feedback(status, error.name === 'AbortError' ? '밴드 열기를 누르면 다시 공유할 수 있습니다.' :
          '사진 공유를 열지 못했습니다. 밴드에서 사진을 직접 첨부해 주세요.', error.name !== 'AbortError');
      });
      return;
    }
    feedback(status, draft.files.length ? '글쓰기 화면에서 사진을 첨부해 주세요.' : '밴드에서 게시할 곳을 선택하세요.');
    openBandText(draft.text);
    if (onMobile()) {
      clearTimeout(fallbackTimer);
      fallbackTimer = setTimeout(alternatives, 2000);
    }
  }

  function openPrepared(draft) {
    if (!isCurrent(draft) || !draft.text.trim()) return;
    prepared = draft;
    direct.hidden = web.hidden = true;
    direct.href = bandUrl(draft.text, true);
    web.href = bandUrl(draft.text, false);
    next.hidden = false;
    if (navigator.userActivation?.isActive === false) {
      feedback(status, '밴드 열기를 누르면 준비한 문안으로 이어집니다.');
      return;
    }
    launch(draft);
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(fallbackTimer); });
  choose.addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => {
    addPhotos(getScope(), [...picker.files]);
    picker.value = '';
  });
  open.addEventListener('click', () => { if (prepared) launch(prepared); });
  refresh();
  return { openPrepared, refresh, setReadPhoto, snapshot };
}
