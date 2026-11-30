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

let attachmentDB;
function openAttachments() {
  if (!attachmentDB) attachmentDB = new Promise((resolve, reject) => {
    const request = indexedDB.open('italyguksi.band-attachments', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('photos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => { attachmentDB = null; throw error; });
  return attachmentDB;
}

// Read and modify one report in one transaction so two open tabs can both add photos.
async function storedPhotos(key, change) {
  const db = await openAttachments();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', change ? 'readwrite' : 'readonly');
    const store = tx.objectStore('photos');
    const request = store.get(key);
    let rows;
    request.onsuccess = () => {
      rows = request.result || [];
      if (change) {
        rows = change(rows);
        if (rows.length) store.put(rows, key);
        else store.delete(key);
      }
    };
    tx.oncomplete = () => resolve(rows);
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
}

export function initBandShare({ root, element, feedback, getScope, getText }) {
  const attachments = new Map();
  const queues = new Map();
  const empty = [];
  const filesFor = scope => attachments.get(scope) || empty;
  const primary = document.getElementById({ 'monthly-band': 'monthly-copy', 'lunch-band': 'save-lunch', 'closing-band': 'copy-report' }[root.id]);
  function loadFiles(scope, change, additions) {
    if (!scope) return;
    if (!change && queues.has(scope)) return queues.get(scope);
    const job = Promise.resolve(queues.get(scope)).catch(() => {}).then(async () => {
      const key = root.id + '/' + scope;
      const incoming = additions ? await additions : [];
      const mutate = change && (rows => change(rows, incoming));
      try {
        const rows = await storedPhotos(key, mutate);
        attachments.set(scope, rows.map(row => new File([row.bytes ?? row.blob], row.name, { type: row.type ?? row.blob?.type, lastModified: row.lastModified })));
      } catch {
        if (change) {
          const old = filesFor(scope).map(file => ({ blob: file, name: file.name, size: file.size, lastModified: file.lastModified, read: file.readPhoto }));
          attachments.set(scope, mutate(old).map(row => Object.assign(row.blob ||
            new File([row.bytes], row.name, { type: row.type, lastModified: row.lastModified }), { readPhoto: row.read })));
          feedback(status, '사진은 현재 화면에서 공유할 수 있습니다. 이 기기에 첨부 사본을 보관하지 못했습니다.', true);
        }
      }
      if (scope === getScope()) refresh();
    });
    queues.set(scope, job.catch(() => {}));
    return job;
  }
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
    loadFiles(scope);
    if (prepared && (prepared.scope !== scope || prepared.text !== getText())) clearPrepared();
    const selected = filesFor(scope);
    for (const button of [primary, open]) {
      if (!button) continue;
      if (selected.length) button.dataset.photos = '사진 ' + selected.length + '장';
      else delete button.dataset.photos;
    }
    files.hidden = !selected.length;
    files.replaceChildren(...selected.map(file => {
      const row = element('li');
      const remove = element('button', 'quiet', '삭제');
      remove.type = 'button';
      remove.setAttribute('aria-label', file.name + ' 첨부 삭제');
      remove.addEventListener('click', () => {
        clearPrepared();
        loadFiles(scope, rows => rows.filter(row => !sameFile(row, file)));
      });
      row.append(element('span', '', file.name), remove);
      return row;
    }));
  }

  async function addPhotos(scope, incoming, read = false) {
    if (!scope) return;
    const valid = incoming.filter(file => file.type.startsWith('image/') || /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(file.name));
    if (!valid.length) return;
    clearPrepared();
    const additions = Promise.all(valid.map(async file => ({
      bytes: await file.arrayBuffer(), name: file.name, size: file.size, type: file.type, lastModified: file.lastModified, read,
    })));
    return loadFiles(scope, (rows, incoming) => {
      const combined = read ? rows.filter(row => !row.read) : [...rows];
      for (const file of incoming) if (!combined.some(row => sameFile(row, file))) combined.push(file);
      return combined;
    }, additions);
  }

  const setReadPhoto = (scope, file) => addPhotos(scope, [file], true);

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
      navigator.share({ text: draft.text, files: draft.files }).then(() => {
        if (prepared === draft) clearPrepared();
        loadFiles(draft.scope, rows => rows.filter(row => !draft.files.some(file => sameFile(row, file))));
      }).catch(error => {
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

  async function openPrepared(draft) {
    await loadFiles(draft.scope);
    draft = { ...draft, files: filesFor(draft.scope) };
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
    addPhotos(getScope(), [...picker.files]).catch(() => feedback(status, '선택한 사진을 열 수 없습니다. 다시 선택해 주세요.', true));
    picker.value = '';
  });
  open.addEventListener('click', () => { if (prepared) launch(prepared); });
  refresh();
  return { openPrepared, refresh, setReadPhoto, snapshot };
}
