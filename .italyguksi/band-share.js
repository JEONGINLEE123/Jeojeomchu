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

export function initBandShare({ root, element, feedback, getScope, getText }) {
  let prepared;
  let fallbackTimer;
  const next = element('div', 'section-actions');
  const open = element('button', 'quiet', '밴드 열기');
  open.type = 'button';
  const web = element('a', 'quiet', '웹 밴드 열기');
  web.target = '_blank';
  web.rel = 'noopener noreferrer';
  web.hidden = true;
  const status = element('p', 'feedback');
  status.setAttribute('role', 'status');
  next.append(open, web);
  root.append(next, status);

  function clearPrepared() {
    clearTimeout(fallbackTimer);
    prepared = null;
    root.hidden = true;
    web.hidden = true;
    web.removeAttribute('href');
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

  function launch(draft) {
    if (prepared !== draft || !isCurrent(draft)) return;
    feedback(status, '밴드에서 게시할 곳을 선택하세요.');
    openBandText(draft.text);
    if (onMobile()) {
      clearTimeout(fallbackTimer);
      fallbackTimer = setTimeout(() => {
        if (prepared === draft && !document.hidden) web.hidden = false;
      }, 2000);
    }
  }

  function openPrepared(draft) {
    if (!isCurrent(draft) || !draft.text.trim()) return;
    prepared = draft;
    web.hidden = true;
    web.href = bandUrl(draft.text, false);
    root.hidden = false;
    if (navigator.userActivation?.isActive === false) {
      feedback(status, '밴드 열기를 누르면 준비한 문안으로 이어집니다.');
      return;
    }
    launch(draft);
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(fallbackTimer); });
  open.addEventListener('click', () => { if (prepared) launch(prepared); });
  clearPrepared();
  return { openPrepared, refresh, snapshot };
}
