// Giriş / kayıt sayfası
const message = document.getElementById('message');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');

// Girişten sonra nereye dönülecek? (?next=/seats.html?id=3)
// Yalnızca site içi yollar kabul edilir. "//kotu-site.com" gibi adresler reddedilir
// (açık yönlendirme / open redirect saldırısına karşı).
function nextUrl() {
  const next = getParam('next');
  const isSafe = next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\');
  return isSafe ? next : '/';
}

// Zaten giriş yapılmışsa bu sayfada işi yok
if (Auth.token) location.replace(nextUrl());

function switchTab(name) {
  const isLogin = name === 'login';
  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;
  tabLogin.setAttribute('aria-selected', String(isLogin));
  tabRegister.setAttribute('aria-selected', String(!isLogin));
  showAlert(message, '');
}

tabLogin.addEventListener('click', () => switchTab('login'));
tabRegister.addEventListener('click', () => switchTab('register'));

async function login(email, password) {
  const { token, user } = await api('/auth/login', { method: 'POST', body: { email, password } });
  Auth.save(token, user);
  location.href = nextUrl();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault(); // sayfanın yeniden yüklenmesini engelle, isteği JS ile gönder
  const button = loginForm.querySelector('button[type="submit"]');
  const data = new FormData(loginForm);

  button.disabled = true;
  try {
    await login(data.get('email'), data.get('password'));
  } catch (err) {
    showAlert(message, err.message, 'error', err.details);
    button.disabled = false;
  }
});

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = registerForm.querySelector('button[type="submit"]');
  const data = new FormData(registerForm);
  const body = {
    full_name: data.get('full_name'),
    email: data.get('email'),
    password: data.get('password')
  };

  button.disabled = true;
  try {
    await api('/auth/register', { method: 'POST', body });
    await login(body.email, body.password); // kayıttan sonra otomatik giriş
  } catch (err) {
    showAlert(message, err.message, 'error', err.details);
    button.disabled = false;
  }
});