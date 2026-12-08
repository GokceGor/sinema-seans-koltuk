// Film detay sayfası: film bilgisi + gelecekteki seanslar (güne göre gruplu)
const movieId = getParam('id');
const message = document.getElementById('message');

// "2026-12-09" -> "9 Aralık Çarşamba"
function formatDay(day) {
  return new Date(`${day}T00:00`).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    weekday: 'long'
  });
}

function renderScreenings(screenings) {
  if (screenings.length === 0) {
    return [el('p', { class: 'empty' }, 'Bu film için yakında seans bulunmuyor.')];
  }

  // Seansları güne göre grupla: { "2026-12-09": [...], "2026-12-10": [...] }
  const byDay = new Map();
  for (const s of screenings) {
    const day = s.starts_at.slice(0, 10);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(s);
  }

  return [...byDay].map(([day, items]) =>
    el('div', { class: 'screening-day' },
      el('h3', {}, formatDay(day)),
      el('div', { class: 'screening-list' },
        items.map((s) =>
          el('a', { class: 'screening', href: `/seats.html?screening=${s.id}` },
            el('span', { class: 'time' }, s.starts_at.slice(11, 16)),
            el('span', { class: 'info' }, `${s.hall_name} · ${formatPrice(s.price)}`)
          )
        )
      )
    )
  );
}

async function init() {
  if (!/^\d+$/.test(movieId || '')) {
    showAlert(message, 'Geçersiz film adresi.');
    return;
  }

  try {
    // İki isteği aynı anda gönder, ikisinin de bitmesini bekle
    const [movie, screenings] = await Promise.all([
      api(`/movies/${movieId}`),
      api(`/screenings?movieId=${movieId}`)
    ]);

    document.title = `${movie.title} · Sinema`;
    document.getElementById('poster').replaceChildren(posterFor(movie));
    document.getElementById('title').textContent = movie.title;
    // filter(Boolean): türü/yılı olmayan filmde boş değerleri atla
    const meta = [
      movie.genre && el('span', { class: 'chip' }, movie.genre),
      el('span', {}, `${movie.duration_min} dakika`),
      movie.release_year && el('span', {}, movie.release_year)
    ].filter(Boolean);
    document.getElementById('meta').replaceChildren(...meta);
    document.getElementById('description').textContent = movie.description || 'Açıklama eklenmemiş.';
    document.getElementById('screenings').replaceChildren(...renderScreenings(screenings));
    document.getElementById('movie').hidden = false;
  } catch (err) {
    showAlert(message, err.status === 404 ? 'Film bulunamadı.' : err.message);
  }
}

init();