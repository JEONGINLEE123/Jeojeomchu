function bandUrl(text) {
  const url = new URL('bandapp://create/post');
  url.searchParams.set('text', text);
  url.searchParams.set('route', location.hostname);
  return url.href.replaceAll('+', '%20');
}

export function initBandShare({ root, element, feedback, getScope, getText }) {
  let prepared;
  const actions = element('div', 'section-actions');
  const app = element('a', 'quiet', '밴드 앱 다시 열기');
  const status = element('p', 'visually-hidden');
  status.setAttribute('role', 'status');
  actions.append(app);
  root.append(actions, status);

  function clearPrepared() {
    prepared = null;
    root.hidden = true;
    app.removeAttribute('href');
    feedback(status, '');
  }

  const isCurrent = draft => draft.scope && draft.scope === getScope() && draft.text === getText();

  function refresh() {
    if (prepared && !isCurrent(prepared)) clearPrepared();
  }

  function snapshot(text) {
    clearPrepared();
    return { scope: getScope(), text };
  }

  function openPrepared(draft) {
    if (!isCurrent(draft) || !draft.text.trim() || document.hidden) return;
    prepared = draft;
    root.hidden = false;
    app.href = bandUrl(draft.text);
    feedback(status, '밴드 앱이 열리지 않으면 다시 열기를 눌러 주세요.');
    app.click();
  }

  app.addEventListener('click', event => {
    if (!prepared || !isCurrent(prepared)) event.preventDefault();
  });
  clearPrepared();
  return { openPrepared, refresh, snapshot };
}
