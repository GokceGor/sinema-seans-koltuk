// Koltuk seçim sayfası: salon planını çizer, koltuk seçtirir, rezervasyonu gönderir.
const MAX_SEATS = 10;
const screeningId = getParam('screening');

const message = document.getElementById('message');
const seatMap = document.getElementById('seat-map');
const reserveBtn = document.getElementById('reserve-btn');

let screening = null;          // seans bilgisi (film, salon, fiyat...)
const selected = new Map();    // seçili koltuklar: id -> "A5"

function updateSummary() {
  const labels = [...selected.values()];
  const count = labels.length;
  document.getElementById('selected-seats').textContent = count ? labels.join(', ') : 'Henüz koltuk seçmedin.';
  document.getElementById('seat-count').textContent = count;
  document.getElementById('total-price').textContent = formatPrice(count * Number(screening.price));
  reserveBtn.disabled = count === 0;
}

function toggleSeat(button, seat) {
  const label = `${seat.row_label}${seat.seat_number}`;
  if (selected.has(seat.id)) {
    selected.delete(seat.id);
  } else {
    if (selected.size >= MAX_SEATS) {
      showAlert(message, `En fazla ${MAX_SEATS} koltuk seçebilirsin.`);
      return;
    }
    selected.set(seat.id, label);
  }
  const isOn = selected.has(seat.id);
  button.classList.toggle('selected', isOn);
  button.setAttribute('aria-pressed', String(isOn));
  showAlert(message, '');
  updateSummary();
}

// Koltukları sıralara ayırıp çiz. Ortadaki koridor için her sıranın ortasına boşluk koyuyoruz.
function renderSeats(seats) {
  const rows = new Map();
  for (const seat of seats) {
    if (!rows.has(seat.row_label)) rows.set(seat.row_label, []);
    rows.get(seat.row_label).push(seat);
  }

  seatMap.replaceChildren(
    ...[...rows].map(([rowLabel, rowSeats]) => {
      const aisleAfter = Math.ceil(rowSeats.length / 2);
      return el('div', { class: 'seat-row' },
        el('span', { class: 'row-label', 'aria-hidden': 'true' }, rowLabel),
        rowSeats.map((seat) => {
          const label = `${seat.row_label}${seat.seat_number}`;
          const isSelected = selected.has(seat.id);
          const button = el('button', {
            type: 'button',
            class: `seat${seat.taken ? ' taken' : ''}${isSelected ? ' selected' : ''}${seat.seat_number === aisleAfter ? ' aisle' : ''}`,
            disabled: seat.taken,
            'aria-pressed': seat.taken ? null : String(isSelected),
            'aria-label': `${label}${seat.taken ? ', dolu' : ''}`,
            title: label
          }, seat.seat_number);
          if (!seat.taken) button.addEventListener('click', () => toggleSeat(button, seat));
          return button;
        }),
        el('span', { class: 'row-label', 'aria-hidden': 'true' }, rowLabel)
      );
    })
  );
}

async function loadSeats() {
  const data = await api(`/screenings/${screeningId}/seats`);
  screening = data.screening;

  // Bu arada başkası tarafından alınmış koltukları seçimden çıkar
  for (const seat of data.seats) {
    if (seat.taken) selected.delete(seat.id);
  }
  renderSeats(data.seats);
  updateSummary();
  return data;
}

async function reserve() {
  // Rezervasyon için giriş şart: giriş yoksa login'e gönder, sonra bu sayfaya geri dön
  if (!requireLogin()) return;

  reserveBtn.disabled = true;
  try {
    const reservation = await api('/reservations', {
      method: 'POST',
      body: { screening_id: Number(screeningId), seat_ids: [...selected.keys()] }
    });
    selected.clear();
    showAlert(message,
      `Rezervasyonun alındı! Koltuklar: ${reservation.seats} · Toplam: ${formatPrice(reservation.total_price)}`,
      'success');
    message.append(' ', el('a', { href: '/my-reservations.html' }, 'Rezervasyonlarıma git →'));
  } catch (err) {
    showAlert(message, err.status === 409
      ? 'Seçtiğin koltuklardan biri az önce başkası tarafından alındı. Plan güncellendi, lütfen tekrar seç.'
      : err.message, 'error', err.details);
  }
  await loadSeats(); // dolu/boş durumunu tazele
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

reserveBtn.addEventListener('click', reserve);

async function init() {
  if (!/^\d+$/.test(screeningId || '')) {
    showAlert(message, 'Geçersiz seans adresi.');
    return;
  }
  try {
    await loadSeats();
    document.title = `${screening.movie_title} · Koltuk Seçimi`;
    document.getElementById('back-link').href = `/movie.html?id=${screening.movie_id}`;
    document.getElementById('booking-title').textContent = screening.movie_title;
    document.getElementById('booking-info').textContent =
      `${formatDateTime(screening.starts_at)} · ${screening.hall_name}`;
    document.getElementById('unit-price').textContent = formatPrice(screening.price);
    document.getElementById('booking').hidden = false;

    if (new Date(screening.starts_at.replace(' ', 'T')) <= new Date()) {
      showAlert(message, 'Bu seans başlamış ya da geçmiş, rezervasyon yapılamaz.');
      reserveBtn.disabled = true;
      reserveBtn.hidden = true;
    }
  } catch (err) {
    showAlert(message, err.status === 404 ? 'Seans bulunamadı.' : err.message);
  }
}

init();
