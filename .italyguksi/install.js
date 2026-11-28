(() => {
  const button = document.querySelector('[data-install]');
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;

  const userAgent = navigator.userAgent;
  const isAppleMobile = /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1);
  let deferredPrompt;
  let dialog;

  function showInstructions() {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'install-dialog';
      dialog.setAttribute('aria-labelledby', 'install-title');
      dialog.innerHTML = '<h2 id="install-title">바탕화면에 추가</h2><p></p><p class="field-note" hidden></p>' +
        '<form method="dialog" class="dialog-actions"><button class="quiet" type="submit">닫기</button></form>';
      const instructions = dialog.querySelector('p');
      const note = dialog.querySelector('.field-note');
      if (isAppleMobile) {
        instructions.textContent = 'Safari에서 공유 → 홈 화면에 추가 → 추가를 누르세요.';
        note.textContent = 'Safari에 저장한 품목과 초안을 이어서 쓰려면, 추가 화면에 웹 앱으로 열기 옵션이 있을 때 끄고 추가하세요.';
        note.hidden = false;
      } else if (/Android/i.test(userAgent)) {
        instructions.textContent = 'Chrome의 더보기(⋮) 메뉴에서 설치 및 바로가기 만들기 → 설치를 누르세요. 홈 화면에 추가로 표시될 수도 있습니다.';
      } else {
        instructions.textContent = 'Chrome의 주소 표시줄에 있는 설치 아이콘을 누르세요. 또는 더보기(⋮) 메뉴에서 전송, 저장, 공유 → 페이지를 앱으로 설치를 선택하세요.';
      }
      document.body.append(dialog);
    }
    dialog.showModal();
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = undefined;
    button.hidden = true;
  });

  button.addEventListener('click', async () => {
    const prompt = deferredPrompt;
    deferredPrompt = undefined;
    if (isAppleMobile || (!prompt && typeof navigator.install !== 'function')) {
      showInstructions();
      return;
    }
    button.disabled = true;
    try {
      if (prompt) {
        await prompt.prompt();
        if ((await prompt.userChoice).outcome === 'accepted') button.hidden = true;
      } else {
        await navigator.install();
        button.hidden = true;
      }
    } catch (error) {
      if (error.name !== 'AbortError') showInstructions();
    } finally {
      button.disabled = false;
    }
  });
  button.hidden = false;
})();
