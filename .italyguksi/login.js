const loginError = document.querySelector('#login-error');
const error = new URLSearchParams(location.search).get('error');
if (error === 'password' || error === 'retry') {
  loginError.textContent = error === 'retry'
    ? '입력 횟수를 초과했습니다. 잠시 후 다시 시도해 주세요.'
    : '비밀번호가 맞지 않습니다.';
  loginError.hidden = false;
  const passwordField = document.querySelector('#password');
  passwordField.setAttribute('aria-invalid', 'true');
  passwordField.focus();
}
