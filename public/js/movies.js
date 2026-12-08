// Ana sayfa: film listesi + arama + tür filtresi + sayfalama
const PAGE_SIZE = 8;

const grid = document.getElementById('movie-grid');
const pagination = document.getElementById('pagination');
const message = document.getElementById('message');
const resultCount = document.getElementById('result-count');
const filters = document.getElementById('filters');
const searchInput = document.getElementById('search');
const genreSelect = document.getElementById('genre');

// Durum adres çubuğundan okunur: sayfa yenilense ya da bağlantı paylaşılsa da aynı liste gelir
const state = {
  search: getParam('search') || '',
  genre: getParam('genre') || '',
  page: Math.max(1, Number(getParam('page')) || 1)
};
searchInput.value = state.search;
genreSelect.value = state.genre;

function movieCard(movie) {
  return el('a', { class: 'movie-card', href: `/movie.html?id=${movie.id}` },
    posterFor(movie),
    el('div', { class: 'body' },
      el('h2', {}, movie.title),
      el('div', { class: 'meta' },
        movie.genre && el('span', { class: 'chip' }, movie.genre),
        el('span', {}, `${movie.duration_min} dk`),
        movie.release_year && el('span', {}, movie.release_year)
      )
    )
  );
}

function renderPagination({ page, totalPages }) {
  if (totalPages <= 1) {
    pagination.replaceChildren();
    return;
  }
  pagination.replaceChildren(
    el('button', {
      class: 'btn secondary small',
      type: 'button',
      disabled: page <= 1,
      onclick: () => goToPage(page - 1)
    }, '← Önceki'),
    el('span', { class: 'muted' }, `Sayfa ${page} / ${totalPages}`),
    el('button', {
      class: 'btn secondary small',
      type: 'button',
      disabled: page >= totalPages,
      onclick: () => goToPage(page + 1)
    }, 'Sonraki →')
  );
}

function goToPage(page) {
  state.page = page;
  loadMovies();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Adres çubuğunu mevcut filtrelere göre güncelle (sayfa yeniden yüklenmeden)
function syncUrl() {
  const params = new URLSearchParams();
  if (state.search) params.set('search', state.search);
  if (state.genre) params.set('genre', state.genre);
  if (state.page > 1) params.set('page', state.page);
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

async function loadMovies() {
  syncUrl();
  const params = new URLSearchParams({ page: state.page, limit: PAGE_SIZE });
  if (state.search) params.set('search', state.search);
  if (state.genre) params.set('genre', state.genre);

  try {
    const { data, pagination: info } = await api(`/movies?${params}`);
    showAlert(message, '');
    resultCount.textContent = info.total ? `${info.total} film` : '';

    if (data.length === 0) {
      grid.replaceChildren(el('p', { class: 'empty' }, 'Aramanıza uygun film bulunamadı.'));
    } else {
      grid.replaceChildren(...data.map(movieCard));
    }
    renderPagination(info);
  } catch (err) {
    showAlert(message, err.message);
  }
}

// Arama: her tuşta değil, yazmayı bıraktıktan 300 ms sonra istek at (gereksiz istekleri önler)
let searchTimer;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = searchInput.value.trim();
    state.page = 1;
    loadMovies();
  }, 300);
});

genreSelect.addEventListener('change', () => {
  state.genre = genreSelect.value;
  state.page = 1;
  loadMovies();
});

filters.addEventListener('submit', (event) => event.preventDefault()); // Enter sayfayı yenilemesin

loadMovies();