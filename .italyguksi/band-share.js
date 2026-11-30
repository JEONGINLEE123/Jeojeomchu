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

export function initBandShare({ root, element, feedback, getScope, getText }) {
  let prepared;
  let fallbackTimer;
  const next = element('div', 'section-actions');
  const app = element('a', 'quiet', '밴드 앱 다시 열기');
  const web = element('a', 'quiet', '웹 밴드 열기');
  const status = element('p', 'feedback');
  status.setAttribute('role', 'status');
  next.append(app, web);
  root.append(next, status);

  function stopFallback() {
    clearTimeout(fallbackTimer);
  }

  function clearPrepared() {
    stopFallback();
    prepared = null;
    root.hidden = true;
    app.removeAttribute('href');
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

  function openPrepared(draft) {
    if (!isCurrent(draft) || !draft.text.trim() || document.hidden) return;
    stopFallback();
    prepared = draft;
    root.hidden = false;
    const mobile = onMobile();
    app.hidden = !mobile;
    app.href = bandUrl(draft.text, true);
    web.href = bandUrl(draft.text, false);
    feedback(status, '밴드 글쓰기 화면을 여는 중입니다.');
    if (!mobile) {
      web.click();
      return;
    }

    // iOS and Android may block the app link after saving has used up the tap.
    // A same-tab HTTPS navigation can still reach BAND without opening a popup.
    fallbackTimer = setTimeout(() => {
      if (prepared !== draft || !isCurrent(draft) || document.hidden) return;
      feedback(status, '웹 밴드에서 글쓰기 화면을 엽니다.');
      web.click();
    }, 2200);
    app.click();
  }

  function guardLink(event) {
    if (event.isTrusted) stopFallback();
    if (!prepared || !isCurrent(prepared)) event.preventDefault();
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) stopFallback(); });
  window.addEventListener('blur', stopFallback);
  window.addEventListener('pagehide', stopFallback);
  app.addEventListener('click', guardLink);
  web.addEventListener('click', guardLink);
  clearPrepared();
  return { openPrepared, refresh, snapshot };
}
