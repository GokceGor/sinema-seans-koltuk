// Yönetim paneli: film, salon ve seans ekleme / düzenleme / silme (yalnızca admin)
const message = document.getElementById('message');
const movieForm = document.getElementById('movie-form');
const hallForm = document.getElementById('hall-form');
const screeningForm = document.getElementById('screening-form');

let movies = [];
let halls = [];
let editingMovieId = null;
let editingScreeningId = null;

// ---------- ortak ----------
function notify(text, type = 'success', details) {
  showAlert(message, text, type, details);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function actionButtons(...buttons) {
  return el('td', {}, el('div', { class: 'actions' }, ...buttons));
}

// Formdaki boş alanları göndermeyelim (sunucu "opsiyonel" alanları boş kabul eder)
function formData(form) {
  const data = {};
  for (const [key, value] of new FormData(form)) {
    const v = String(value).trim();
    if (v !== '') data[key] = v;
  }
  return data;
}

// Sekmeler
document.querySelectorAll('.admin-tabs [data-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.admin-tabs [data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    for (const name of ['movies', 'halls', 'screenings']) {
      document.getElementById(`tab-${name}`).hidden = name !== tab.dataset.tab;
    }
    showAlert(message, '');
  });
});

// ---------- FİLMLER ----------
function resetMovieForm() {
  editingMovieId = null;
  movieForm.reset();
  document.getElementById('movie-form-title').textContent = 'Yeni film ekle';
  movieForm.querySelector('[data-cancel]').hidden = true;
}

function editMovie(movie) {
  editingMovieId = movie.id;
  document.getElementById('movie-form-title').textContent = `Düzenle: ${movie.title}`;
  for (const name of ['title', 'genre', 'duration_min', 'release_year', 'poster_url', 'description']) {
    movieForm.elements[name].value = movie[name] ?? '';
  }
  movieForm.querySelector('[data-cancel]').hidden = false;
  movieForm.scrollIntoView({ behavior: 'smooth' });
}

async function deleteMovie(movie) {
  if (!confirm(`"${movie.title}" silinsin mi? Filme ait seanslar ve rezervasyonlar da silinir.`)) return;
  try {
    await api(`/movies/${movie.id}`, { method: 'DELETE' });
    notify(`"${movie.title}" silindi.`);
    if (editingMovieId === movie.id) resetMovieForm();
    await loadMovies();
    await loadScreenings();
  } catch (err) {
    notify(err.message, 'error');
  }
}

async function loadMovies() {
  const { data } = await api('/movies?limit=50');
  movies = data;
  document.getElementById('movie-rows').replaceChildren(
    ...movies.map((m) =>
      el('tr', {},
        el('td', {}, el('div', { class: 'cell-movie' }, posterFor(m), el('strong', {}, m.title))),
        el('td', {}, m.genre || '—'),
        el('td', {}, `${m.duration_min} dk`),
        el('td', {}, m.release_year || '—'),
        actionButtons(
          el('button', { class: 'btn secondary small', type: 'button', onclick: async () => editMovie(await api(`/movies/${m.id}`)) }, 'Düzenle'),
          el('button', { class: 'btn danger small', type: 'button', onclick: () => deleteMovie(m) }, 'Sil')
        )
      )
    )
  );
  // Seans formundaki film listesini de güncelle
  document.getElementById('s-movie').replaceChildren(
    el('option', { value: '' }, 'Film seçin'),
    ...movies.map((m) => el('option', { value: m.id }, `${m.title} (${m.duration_min} dk)`))
  );
}

movieForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = formData(movieForm);
  try {
    if (editingMovieId) {
      await api(`/movies/${editingMovieId}`, { method: 'PUT', body });
      notify(`"${body.title}" güncellendi.`);
    } else {
      await api('/movies', { method: 'POST', body });
      notify(`"${body.title}" eklendi.`);
    }
    resetMovieForm();
    await loadMovies();
  } catch (err) {
    notify(err.message, 'error', err.details);
  }
});
movieForm.querySelector('[data-cancel]').addEventListener('click', resetMovieForm);

// ---------- SALONLAR ----------
async function loadHalls() {
  halls = await api('/halls');
  document.getElementById('hall-rows').replaceChildren(
    ...halls.map((h) =>
      el('tr', {},
        el('td', {}, el('strong', {}, h.name)),
        el('td', {}, `${h.row_count} sıra × ${h.seats_per_row} koltuk`),
        el('td', {}, h.seat_count)
      )
    )
  );
  document.getElementById('s-hall').replaceChildren(
    el('option', { value: '' }, 'Salon seçin'),
    ...halls.map((h) => el('option', { value: h.id }, h.name))
  );
}

hallForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = formData(hallForm);
  try {
    const hall = await api('/halls', { method: 'POST', body });
    notify(`"${hall.name}" eklendi (${hall.seat_count} koltuk).`);
    hallForm.reset();
    await loadHalls();
  } catch (err) {
    notify(err.message, 'error', err.details);
  }
});

// ---------- SEANSLAR ----------
// "2026-12-09 13:00:00" -> "2026-12-09T13:00" (datetime-local alanının istediği biçim)
const toInputDate = (value) => value.slice(0, 16).replace(' ', 'T');

function resetScreeningForm() {
  editingScreeningId = null;
  screeningForm.reset();
  document.getElementById('screening-form-title').textContent = 'Yeni seans ekle';
  screeningForm.elements.movie_id.disabled = false;
  screeningForm.elements.hall_id.disabled = false;
  screeningForm.querySelector('[data-cancel]').hidden = true;
}

function editScreening(s) {
  editingScreeningId = s.id;
  document.getElementById('screening-form-title').textContent = 'Seansı düzenle';
  screeningForm.elements.movie_id.value = s.movie_id;
  screeningForm.elements.hall_id.value = s.hall_id;
  // Film ve salon değiştirilemez; yalnızca saat ve fiyat (PATCH ile kısmi güncelleme)
  screeningForm.elements.movie_id.disabled = true;
  screeningForm.elements.hall_id.disabled = true;
  screeningForm.elements.starts_at.value = toInputDate(s.starts_at);
  screeningForm.elements.price.value = s.price;
  screeningForm.querySelector('[data-cancel]').hidden = false;
  screeningForm.scrollIntoView({ behavior: 'smooth' });
}

async function deleteScreening(s) {
  if (!confirm(`${s.movie_title} · ${formatDateTime(s.starts_at)} seansı silinsin mi?`)) return;
  try {
    await api(`/screenings/${s.id}`, { method: 'DELETE' });
    notify('Seans silindi.');
    await loadScreenings();
  } catch (err) {
    notify(err.message, 'error'); // ör. 409: bu seansa ait rezervasyonlar var
  }
}

async function loadScreenings() {
  const screenings = await api('/screenings');
  const rows = document.getElementById('screening-rows');
  if (screenings.length === 0) {
    rows.replaceChildren(el('tr', {}, el('td', { colspan: '5', class: 'muted' }, 'Yaklaşan seans yok.')));
    return;
  }
  rows.replaceChildren(
    ...screenings.map((s) =>
      el('tr', {},
        el('td', {}, formatDateTime(s.starts_at)),
        el('td', {}, el('strong', {}, s.movie_title)),
        el('td', {}, s.hall_name),
        el('td', {}, formatPrice(s.price)),
        actionButtons(
          el('button', { class: 'btn secondary small', type: 'button', onclick: () => editScreening(s) }, 'Düzenle'),
          el('button', { class: 'btn danger small', type: 'button', onclick: () => deleteScreening(s) }, 'Sil')
        )
      )
    )
  );
}

screeningForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = formData(screeningForm);
  try {
    if (editingScreeningId) {
      await api(`/screenings/${editingScreeningId}`, {
        method: 'PATCH',
        body: { starts_at: data.starts_at, price: data.price }
      });
      notify('Seans güncellendi.');
    } else {
      await api('/screenings', { method: 'POST', body: data });
      notify('Seans eklendi.');
    }
    resetScreeningForm();
    await loadScreenings();
  } catch (err) {
    notify(err.message, 'error', err.details);
  }
});
screeningForm.querySelector('[data-cancel]').addEventListener('click', resetScreeningForm);

// ---------- başlangıç ----------
async function init() {
  if (!requireLogin()) return;
  if (!Auth.isAdmin()) {
    // Asıl koruma sunucuda (authorize('admin')); bu yalnızca kullanıcıya bilgi vermek için
    document.querySelectorAll('.admin-tabs, [role="tabpanel"]').forEach((n) => { n.hidden = true; });
    showAlert(message, 'Bu sayfa yalnızca yöneticiler içindir.');
    return;
  }
  // Geçmiş bir tarih seçilmesin
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  screeningForm.elements.starts_at.min = now.toISOString().slice(0, 16);

  try {
    await Promise.all([loadMovies(), loadHalls(), loadScreenings()]);
  } catch (err) {
    notify(err.message, 'error');
  }
}

init();
