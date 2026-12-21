import {
  DEFAULT_USD_TO_KGS,
  fetchLocalComponents,
  fetchUsdRate,
  readStorage,
  STORAGE_KEYS,
  writeStorage,
} from './api.js';
import { addToCart, mountChrome, renderSkeletonCards, showConfirm, showToast } from './common.js';
import {
  escapeHtml,
  formatKgs,
  formatUsd,
  HINTS,
  validateImageUrl,
  validatePrice,
} from './validation.js';

mountChrome('components');

const CATEGORIES = ['Все', 'Видеокарты', 'Процессоры', 'ОЗУ', 'Накопители', 'Периферия', 'Питание'];
const DEFAULT_IMG = '/media/images/component_gpu_rtx_1797838182905.jpg';

let items = [];
let selectedCategory = 'Все';
let searchQuery = '';
let sortBy = 'default';
let currency = localStorage.getItem(STORAGE_KEYS.currency) || 'KGS';
let rateInfo = readStorage(STORAGE_KEYS.rate, {
  rate: DEFAULT_USD_TO_KGS,
  source: 'fallback',
  updatedAt: null,
});
let editingId = null;

const galleryEl = document.getElementById('compGallery');
const stateEl = document.getElementById('compState');
const tabsEl = document.getElementById('compTabs');
const searchEl = document.getElementById('compSearch');
const sortEl = document.getElementById('compSort');
const rateTextEl = document.getElementById('rateText');
const rateBtnEl = document.getElementById('refreshRateBtn');

const detailModal = document.getElementById('compDetailModal');
const formModal = document.getElementById('compFormModal');
const compForm = document.getElementById('compForm');

function formatPrimary(kgs) {
  return currency === 'KGS' ? formatKgs(kgs) : formatUsd(kgs / rateInfo.rate);
}

function formatSecondary(kgs) {
  return currency === 'KGS' ? formatUsd(kgs / rateInfo.rate) : formatKgs(kgs);
}

function renderRateBar() {
  const sourceText =
    rateInfo.source === 'live'
      ? `Курс open.er-api.com${rateInfo.updatedAt ? ` (${rateInfo.updatedAt})` : ''}`
      : 'Резервный курс (API временно недоступно)';
  rateTextEl.innerHTML = `<strong>1 USD = ${rateInfo.rate} сом</strong> · ${sourceText}`;
}

function renderCurrencyBtns() {
  document.querySelectorAll('[data-curr]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-curr') === currency);
  });
}

function renderTabs() {
  tabsEl.innerHTML = CATEGORIES.map(
    (cat) => `
    <button type="button" class="seg-btn ${cat === selectedCategory ? 'active' : ''}" data-cat="${cat}">
      ${cat}
    </button>`,
  ).join('');
  tabsEl.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedCategory = btn.getAttribute('data-cat');
      renderTabs();
      renderGallery();
    });
  });
}

function getFiltered() {
  const q = searchQuery.trim().toLowerCase();
  const list = items.filter((item) => {
    const matchCat = selectedCategory === 'Все' || item.category === selectedCategory;
    const matchQ =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.brand.toLowerCase().includes(q) ||
      item.specLine.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const sorted = [...list];
  if (sortBy === 'price-asc') sorted.sort((a, b) => a.priceKgs - b.priceKgs);
  if (sortBy === 'price-desc') sorted.sort((a, b) => b.priceKgs - a.priceKgs);
  if (sortBy === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return sorted;
}

function renderGallery() {
  stateEl.innerHTML = '';
  const list = getFiltered();

  if (list.length === 0) {
    galleryEl.innerHTML = '';
    stateEl.innerHTML = `
      <div class="state-box">
        <h3>Ничего не найдено</h3>
        <p>Попробуйте изменить поисковый запрос или выбрать другую категорию.</p>
      </div>
    `;
    return;
  }

  galleryEl.innerHTML = list
    .map(
      (item, idx) => `
      <article class="card card-reveal" style="animation-delay:${Math.min(idx * 40, 320)}ms;">
        <button type="button" class="card-media" data-open="${item.id}" aria-label="Подробнее о ${escapeHtml(item.name)}">
          <img src="${escapeHtml(item.image || DEFAULT_IMG)}" alt="${escapeHtml(item.name)}" loading="lazy" referrerpolicy="no-referrer" />
        </button>
        <div class="card-body">
          <p class="card-meta">
            ${escapeHtml(item.brand)} · ${escapeHtml(item.category)} ·
            <span class="${item.inStock ? 'status-in' : 'status-out'}">
              ${item.inStock ? 'В наличии' : 'Под заказ'}
            </span>
          </p>
          <button type="button" class="card-title-btn" data-open="${item.id}">
            ${escapeHtml(item.name)}
          </button>
          <p class="card-sub">${escapeHtml(item.specLine)}</p>
          <div class="card-footer">
            <div>
              <p class="price-main">${formatPrimary(item.priceKgs)}</p>
              <p class="price-sub">${formatSecondary(item.priceKgs)}</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-cart="${item.id}">В корзину</button>
          </div>
        </div>
      </article>`,
    )
    .join('');

  galleryEl.querySelectorAll('[data-open]').forEach((el) => {
    el.addEventListener('click', () => openDetail(Number(el.getAttribute('data-open'))));
  });

  galleryEl.querySelectorAll('[data-cart]').forEach((el) => {
    el.addEventListener('click', () => {
      const item = items.find((i) => i.id === Number(el.getAttribute('data-cart')));
      if (!item) return;
      addToCart({
        key: `comp-${item.id}`,
        title: item.name,
        subtitle: `${item.brand} · ${item.category}`,
        priceKgs: item.priceKgs,
        image: item.image || DEFAULT_IMG,
      });
    });
  });
}

function closeModals() {
  detailModal.classList.remove('open');
  formModal.classList.remove('open');
  if (!document.querySelector('.drawer-overlay.open')) {
    document.body.classList.remove('modal-open');
  }
}

function openDetail(id) {
  const item = items.find((i) => i.id === id);
  if (!item) return;

  document.getElementById('compDetailImg').src = item.image || DEFAULT_IMG;
  document.getElementById('compDetailImg').alt = item.name;
  document.getElementById('compDetailMeta').textContent = `${item.brand} · ${item.category}`;
  document.getElementById('compDetailTitle').textContent = item.name;
  document.getElementById('compDetailSpec').textContent = item.specLine;
  document.getElementById('compDetailDesc').textContent = item.description || '';
  document.getElementById('compDetailPriceMain').textContent = formatPrimary(item.priceKgs);
  document.getElementById('compDetailPriceSub').textContent = formatSecondary(item.priceKgs);
  document.getElementById('compDetailWarranty').textContent = `Гарантия: ${item.warranty} · ${item.inStock ? 'В наличии' : 'Под заказ'}`;

  document.getElementById('compDetailCartBtn').onclick = () => {
    addToCart({
      key: `comp-${item.id}`,
      title: item.name,
      subtitle: `${item.brand} · ${item.category}`,
      priceKgs: item.priceKgs,
      image: item.image || DEFAULT_IMG,
    });
  };
  document.getElementById('compDetailEditBtn').onclick = () => openForm(item.id);
  document.getElementById('compDetailDeleteBtn').onclick = () => {
    showConfirm({
      title: 'Удалить комплектующее?',
      description: `Удалить «${item.name}» из каталога?`,
      onConfirm: () => {
        items = items.filter((i) => i.id !== item.id);
        writeStorage(STORAGE_KEYS.components, items);
        closeModals();
        renderGallery();
        showToast('Комплектующее удалено', 'info');
      },
    });
  };

  detailModal.classList.add('open');
  document.body.classList.add('modal-open');
}

function openForm(id = null) {
  closeModals();
  compForm.reset();
  document.getElementById('compFormError').textContent = '';
  editingId = id;

  if (id !== null) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    document.getElementById('compFormTitle').textContent = 'Редактировать деталь';
    document.getElementById('cName').value = item.name;
    document.getElementById('cBrand').value = item.brand;
    document.getElementById('cCategory').value = item.category;
    document.getElementById('cPrice').value = String(item.priceKgs);
    document.getElementById('cWarranty').value = item.warranty;
    document.getElementById('cSpec').value = item.specLine;
    document.getElementById('cImage').value = item.image || '';
    document.getElementById('cDesc').value = item.description || '';
    document.getElementById('cStock').checked = Boolean(item.inStock);
  } else {
    document.getElementById('compFormTitle').textContent = 'Добавить комплектующее';
    document.getElementById('cWarranty').value = '24 мес.';
    document.getElementById('cStock').checked = true;
  }

  formModal.classList.add('open');
  document.body.classList.add('modal-open');
}

compForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const errEl = document.getElementById('compFormError');
  errEl.textContent = '';

  const name = document.getElementById('cName').value.trim();
  const priceRaw = document.getElementById('cPrice').value.trim();
  const image = document.getElementById('cImage').value.trim();

  if (name.length < 2) {
    errEl.textContent = 'Введите название комплектующего.';
    return;
  }
  if (!validatePrice(priceRaw)) {
    errEl.textContent = HINTS.price;
    return;
  }
  if (!validateImageUrl(image)) {
    errEl.textContent = HINTS.imageUrl;
    return;
  }

  const nextItem = {
    id: editingId !== null ? editingId : Date.now(),
    name,
    brand: document.getElementById('cBrand').value.trim() || 'OEM',
    category: document.getElementById('cCategory').value,
    priceKgs: Number(priceRaw.replace(/\s+/g, '')),
    warranty: document.getElementById('cWarranty').value.trim() || '24 мес.',
    specLine: document.getElementById('cSpec').value.trim() || document.getElementById('cCategory').value,
    image: image || DEFAULT_IMG,
    description:
      document.getElementById('cDesc').value.trim() ||
      'Оригинальный компонент с проверкой совместимости и гарантией.',
    inStock: document.getElementById('cStock').checked,
  };

  if (editingId !== null) {
    items = items.map((i) => (i.id === editingId ? nextItem : i));
    showToast(`«${nextItem.name}» обновлён`, 'success');
  } else {
    items = [nextItem, ...items];
    showToast(`«${nextItem.name}» добавлен`, 'success');
  }

  writeStorage(STORAGE_KEYS.components, items);
  closeModals();
  renderGallery();
});

async function refreshRate(toast = false) {
  const icon = rateBtnEl.querySelector('svg');
  if (icon) icon.classList.add('is-spinning');
  rateBtnEl.disabled = true;
  try {
    rateInfo = await fetchUsdRate();
    renderRateBar();
    renderGallery();
    if (toast) showToast(`Курс обновлён: 1 USD = ${rateInfo.rate} сом`, 'success');
  } catch {
    rateInfo = { ...rateInfo, source: 'fallback' };
    renderRateBar();
    if (toast) showToast('API курса недоступно, используется резервный курс', 'error');
  } finally {
    if (icon) icon.classList.remove('is-spinning');
    rateBtnEl.disabled = false;
  }
}

async function loadComponents(forceReset = false) {
  stateEl.innerHTML = '';
  renderSkeletonCards(galleryEl, 6);
  try {
    if (!forceReset) {
      const cached = readStorage(STORAGE_KEYS.components, null);
      if (Array.isArray(cached) && cached.length > 0) {
        items = cached;
        renderGallery();
        return;
      }
    }
    items = await fetchLocalComponents();
    writeStorage(STORAGE_KEYS.components, items);
    renderGallery();
    if (forceReset) showToast('Каталог восстановлен из components.json', 'info');
  } catch (err) {
    galleryEl.innerHTML = '';
    stateEl.innerHTML = `
      <div class="state-box error">
        <h3>Ошибка загрузки комплектующих</h3>
        <p>${escapeHtml(err.message)}</p>
        <button type="button" class="btn btn-primary" id="retryCompBtn">Повторить</button>
      </div>
    `;
    document.getElementById('retryCompBtn').addEventListener('click', () => loadComponents(true));
  }
}

document.getElementById('addCompBtn').addEventListener('click', () => openForm(null));
document.getElementById('resetCompBtn').addEventListener('click', () => loadComponents(true));
rateBtnEl.addEventListener('click', () => refreshRate(true));
searchEl.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderGallery();
});
sortEl.addEventListener('change', (e) => {
  sortBy = e.target.value;
  renderGallery();
});
document.querySelectorAll('[data-curr]').forEach((btn) => {
  btn.addEventListener('click', () => {
    currency = btn.getAttribute('data-curr');
    localStorage.setItem(STORAGE_KEYS.currency, currency);
    renderCurrencyBtns();
    renderGallery();
  });
});
document.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', closeModals));
detailModal.addEventListener('click', (e) => {
  if (e.target === detailModal) closeModals();
});
formModal.addEventListener('click', (e) => {
  if (e.target === formModal) closeModals();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModals();
});

renderRateBar();
renderCurrencyBtns();
renderTabs();
loadComponents(false);
refreshRate(false);
