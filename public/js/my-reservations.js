// Rezervasyonlarım: giriş yapan kullanıcının biletleri, yaklaşan biletleri iptal etme
const message = document.getElementById('message');
const list = document.getElementById('reservations');

function isUpcoming(r) {
  return new Date(r.starts_at.replace(' ', 'T')) > new Date();
}

function ticket(r) {
  const upcoming = isUpcoming(r);
  return el('article', { class: `ticket${upcoming ? '' : ' past'}` },
    el('div', { class: 'ticket-main' },
      el('h2', {}, r.movie_title),
      el('p', { class: 'muted' }, `${formatDateTime(r.starts_at)} · ${r.hall_name}`),
      el('p', {}, el('strong', {}, 'Koltuklar: '), r.seats)
    ),
    el('div', { class: 'ticket-side' },
      el('span', { class: 'ticket-price' }, formatPrice(r.total_price)),
      el('span', { class: 'muted small' }, `${r.seat_count} bilet`),
      upcoming
        ? el('button', { class: 'btn danger small', type: 'button', onclick: () => cancel(r) }, 'İptal et')
        : el('span', { class: 'badge' }, 'Geçmiş')
    )
  );
}

async function cancel(r) {
  if (!confirm(`${r.movie_title} (${r.seats}) rezervasyonu iptal edilsin mi?`)) return;
  try {
    await api(`/reservations/${r.id}`, { method: 'DELETE' });
    showAlert(message, 'Rezervasyon iptal edildi, koltuklar boşa çıktı.', 'success');
    load();
  } catch (err) {
    showAlert(message, err.message);
  }
}

async function load() {
  try {
    const reservations = await api('/reservations/me');
    if (reservations.length === 0) {
      list.replaceChildren(
        el('div', { class: 'empty' },
          el('p', {}, 'Henüz bir rezervasyonun yok.'),
          el('a', { href: '/', class: 'btn' }, 'Filmlere göz at')
        )
      );
      return;
    }
    list.replaceChildren(...reservations.map(ticket));
  } catch (err) {
    showAlert(message, err.message);
  }
}

if (requireLogin()) load();
