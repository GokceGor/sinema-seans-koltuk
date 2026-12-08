// Sunucuyla konuşan ortak katman: oturum (token) yönetimi + fetch sarmalayıcısı.
// Tüm sayfalar API'ye bu dosyadaki api() fonksiyonu üzerinden istek atar.

const TOKEN_KEY = 'sinema_token';
const USER_KEY = 'sinema_user';

const Auth = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY));
    } catch {
      return null;
    }
  },
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  isAdmin() {
    return this.user?.role === 'admin';
  }
};

// Kullanım: await api('/movies?page=2')  veya  await api('/auth/login', { method: 'POST', body: {...} })
// Hata durumunda sunucunun mesajını taşıyan bir Error fırlatır (err.status, err.details).
async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (Auth.token) headers.Authorization = `Bearer ${Auth.token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  if (res.status === 204) return null; // içerik yok (ör. silme başarılı)

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // Token'ın süresi dolmuşsa oturumu temizle; kullanıcı tekrar giriş yapsın
    if (res.status === 401 && Auth.token) Auth.clear();

    const err = new Error(data.error || 'Beklenmeyen bir hata oluştu');
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}