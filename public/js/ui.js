// Ortak arayüz yardımcıları: güvenli DOM üretimi, mesajlar, biçimlendirme, üst menü.

// el('a', { href: '/', class: 'logo' }, 'metin', başkaElement)
// XSS KORUMASI: metinler textContent olarak eklenir, HTML olarak YORUMLANMAZ.
// Bir film adı "<script>...</script>" içerse bile ekranda düz yazı olarak görünür, çalışmaz.
// Bu yüzden projede innerHTML ile kullanıcı/veritabanı verisi basmıyoruz.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

// Uyarı kutusuna mesaj yaz (boş mesaj = kutuyu gizle). 400 hatalarındaki alan detaylarını da listeler.
function showAlert(box, message, type = 'error', details) {
  box.replaceChildren();
  box.className = `alert ${type}`;
  if (!message) return;
  box.append(message);
  if (details && details.length) {
    box.append(el('ul', {}, details.map((d) => el('li', {}, d.message))));
  }
}

// "2026-12-05 18:00:00"  ->  "5 Aralık 2026 Cumartesi 18:00"
function formatDateTime(value) {
  const d = new Date(String(value).replace(' ', 'T'));
  return d.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// 175 -> "₺175,00"
function formatPrice(value) {
  return Number(value).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
}

// Adres çubuğundaki ?id=5 gibi parametreleri okumak için
function getParam(name) {
  return new URLSearchParams(location.search).get(name);
}

// Giriş gerektiren sayfalar: giriş yoksa login'e gönder, girişten sonra bu sayfaya geri dön
function requireLogin() {
  if (Auth.token) return true;
  location.href = `/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
  return false;
}

// Üst menü: giriş durumuna ve role göre farklı bağlantılar gösterir
function renderHeader() {
  const header = document.getElementById('site-header');
  if (!header) return;

  const user = Auth.user;
  const here = location.pathname;
  const link = (href, text) =>
    el('a', { href, 'aria-current': here === href ? 'page' : null }, text);

  const nav = el('nav', { class: 'nav', 'aria-label': 'Ana menü' }, link('/', 'Filmler'));

  if (user) {
    nav.append(link('/my-reservations.html', 'Rezervasyonlarım'));
    if (user.role === 'admin') nav.append(link('/admin.html', 'Yönetim'));
    nav.append(
      el('span', { class: 'user' },
        user.full_name, ' ',
        el('span', { class: user.role === 'admin' ? 'badge admin' : 'badge' },
          user.role === 'admin' ? 'Yönetici' : 'Üye')
      ),
      el('button', {
        class: 'link',
        type: 'button',
        onclick: () => {
          Auth.clear();
          location.href = '/';
        }
      }, 'Çıkış')
    );
  } else {
    nav.append(link('/login.html', 'Giriş / Kayıt'));
  }

  header.className = 'site-header';
  header.replaceChildren(
    el('div', { class: 'container' },
      el('a', { href: '/', class: 'logo' }, '🎬 ', el('span', {}, 'Sinema')),
      nav
    )
  );
}

document.addEventListener('DOMContentLoaded', renderHeader); 
// Film afişi: adres varsa resim, yoksa filmin baş harfiyle yumuşak bir kutu
function posterFor(movie) {
  return el('div', { class: 'poster' },
    movie.poster_url
      ? el('img', { src: movie.poster_url, alt: `${movie.title} afişi`, loading: 'lazy' })
      : el('span', { 'aria-hidden': 'true' }, movie.title.charAt(0).toLocaleUpperCase('tr-TR'))
  );
}