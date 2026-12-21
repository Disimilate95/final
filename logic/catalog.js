import {
  DEFAULT_USD_TO_KGS,
  fetchLocalPcs,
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

mountChrome('home');

const CATEGORIES = ['Все', 'Игровой', 'Флагман', 'Для работы', 'Компактный', 'Базовый'];
const DEFAULT_IMG = '/media/images/pc_gansor_workstation_1797837587309.jpg';

let pcs = [];
let selectedCategory = 'Все';
let searchQuery = '';
let sortBy = 'default';
let usdRate = readStorage(STORAGE_KEYS.rate, { rate: DEFAULT_USD_TO_KGS }).rate || DEFAULT_USD_TO_KGS;
let editingId = null;

const galleryEl = document.getElementById('pcGallery');
const stateEl = document.getElementById('pcState');
const tabsEl = document.getElementById('pcTabs');
const searchEl = document.getElementById('pcSearch');
const sortEl = document.getElementById('pcSort');
const countStatEl = document.getElementById('pcCountStat');

const detailModal = document.getElementById('pcDetailModal');
const formModal = document.getElementById('pcFormModal');
const pcForm = document.getElementById('pcForm');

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

function getFilteredPcs() {
  const q = searchQuery.trim().toLowerCase();
  const list = pcs.filter((pc) => {
    const matchCat = selectedCategory === 'Все' || pc.category === selectedCategory;
    const matchQ =
      !q ||
      pc.name.toLowerCase().includes(q) ||
      pc.specs.cpu.toLowerCase().includes(q) ||
      pc.specs.gpu.toLowerCase().includes(q) ||
      pc.category.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const sorted = [...list];
  if (sortBy === 'price-asc') sorted.sort((a, b) => a.priceKgs - b.priceKgs);
  if (sortBy === 'price-desc') sorted.sort((a, b) => b.priceKgs - a.priceKgs);
  if (sortBy === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return sorted;
}

function renderGallery() {
  if (countStatEl) countStatEl.textContent = String(pcs.length);
  stateEl.innerHTML = '';

  const list = getFilteredPcs();
  if (list.length === 0) {
    galleryEl.innerHTML = '';
    stateEl.innerHTML = `
      <div class="state-box">
        <h3>Ничего не найдено</h3>
        <p>Попробуйте изменить поисковый запрос или выбрать другую категорию.</p>
        <button type="button" class="btn btn-outline" id="clearFiltersBtn">Сбросить фильтры</button>
      </div>
    `;
    document.getElementById('clearFiltersBtn').addEventListener('click', () => {
      selectedCategory = 'Все';
      searchQuery = '';
      searchEl.value = '';
      renderTabs();
      renderGallery();
    });
    return;
  }

  galleryEl.innerHTML = list
    .map(
      (pc, idx) => `
      <article class="card card-reveal" style="animation-delay:${Math.min(idx * 45, 360)}ms;">
        <button type="button" class="card-media" data-open="${pc.id}" aria-label="Подробнее о ${escapeHtml(pc.name)}">
          <img src="${escapeHtml(pc.image || DEFAULT_IMG)}" alt="${escapeHtml(pc.name)}" loading="lazy" referrerpolicy="no-referrer" />
        </button>
        <div class="card-body">
          <p class="card-meta">
            ${escapeHtml(pc.category)} ·
            <span class="${pc.inStock ? 'status-in' : 'status-out'}">
              ${pc.inStock ? 'В наличии' : 'Под заказ'}
            </span>
          </p>
          <button type="button" class="card-title-btn" data-open="${pc.id}">
            ${escapeHtml(pc.name)}
          </button>
          <p class="card-sub">${escapeHtml(pc.specs.cpu)} · ${escapeHtml(pc.specs.gpu)}</p>
          <div class="card-footer">
            <div>
              <p class="price-main">${formatKgs(pc.priceKgs)}</p>
              <p class="price-sub">${formatUsd(pc.priceKgs / usdRate)}</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-cart="${pc.id}">В корзину</button>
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
      const pc = pcs.find((item) => item.id === Number(el.getAttribute('data-cart')));
      if (!pc) return;
      addToCart({
        key: `pc-${pc.id}`,
        title: pc.name,
        subtitle: `${pc.specs.cpu} · ${pc.specs.gpu}`,
        priceKgs: pc.priceKgs,
        image: pc.image || DEFAULT_IMG,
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
  const pc = pcs.find((item) => item.id === id);
  if (!pc) return;

  document.getElementById('detailImg').src = pc.image || DEFAULT_IMG;
  document.getElementById('detailImg').alt = pc.name;
  document.getElementById('detailMeta').textContent = `${pc.category} · ${pc.inStock ? 'В наличии' : 'Под заказ'}`;
  document.getElementById('detailTitle').textContent = pc.name;
  document.getElementById('detailDesc').textContent = pc.description || '';
  document.getElementById('detailPriceKgs').textContent = formatKgs(pc.priceKgs);
  document.getElementById('detailPriceUsd').textContent = formatUsd(pc.priceKgs / usdRate);
  document.getElementById('detailSpecs').innerHTML = `
    <div class="spec-row"><dt>Процессор</dt><dd>${escapeHtml(pc.specs.cpu)}</dd></div>
    <div class="spec-row"><dt>Видеокарта</dt><dd>${escapeHtml(pc.specs.gpu)}</dd></div>
    <div class="spec-row"><dt>ОЗУ</dt><dd>${escapeHtml(pc.specs.ram)}</dd></div>
    <div class="spec-row"><dt>Накопитель</dt><dd>${escapeHtml(pc.specs.storage)}</dd></div>
    <div class="spec-row"><dt>Охлаждение</dt><dd>${escapeHtml(pc.specs.cooling)}</dd></div>
    <div class="spec-row"><dt>Гарантия</dt><dd>${escapeHtml(pc.warranty)}</dd></div>
  `;

  document.getElementById('detailCartBtn').onclick = () => {
    addToCart({
      key: `pc-${pc.id}`,
      title: pc.name,
      subtitle: `${pc.specs.cpu} · ${pc.specs.gpu}`,
      priceKgs: pc.priceKgs,
      image: pc.image || DEFAULT_IMG,
    });
  };
  document.getElementById('detailEditBtn').onclick = () => openForm(pc.id);
  document.getElementById('detailDeleteBtn').onclick = () => {
    showConfirm({
      title: 'Удалить сборку?',
      description: `Вы действительно хотите удалить «${pc.name}» из каталога?`,
      onConfirm: () => {
        pcs = pcs.filter((item) => item.id !== pc.id);
        writeStorage(STORAGE_KEYS.pcs, pcs);
        closeModals();
        renderGallery();
        showToast('Сборка удалена из каталога', 'info');
      },
    });
  };

  detailModal.classList.add('open');
  document.body.classList.add('modal-open');
}

function clearFormErrors() {
  pcForm.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
  pcForm.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));
}

function setFieldError(id, message) {
  const input = document.getElementById(id);
  const err = document.getElementById(`${id}Error`);
  if (input) input.classList.add('invalid');
  if (err) err.textContent = message;
}

function openForm(id = null) {
  closeModals();
  clearFormErrors();
  pcForm.reset();
  editingId = id;

  if (id !== null) {
    const pc = pcs.find((item) => item.id === id);
    if (!pc) return;
    document.getElementById('pcFormTitle').textContent = 'Редактировать сборку ПК';
    document.getElementById('pcName').value = pc.name;
    document.getElementById('pcPrice').value = String(pc.priceKgs);
    document.getElementById('pcCategory').value = pc.category;
    document.getElementById('pcImage').value = pc.image || '';
    document.getElementById('pcCpu').value = pc.specs.cpu;
    document.getElementById('pcGpu').value = pc.specs.gpu;
    document.getElementById('pcRam').value = pc.specs.ram;
    document.getElementById('pcStorage').value = pc.specs.storage;
    document.getElementById('pcCooling').value = pc.specs.cooling;
    document.getElementById('pcWarranty').value = pc.warranty || '24 мес.';
    document.getElementById('pcDesc').value = pc.description || '';
    document.getElementById('pcStock').checked = Boolean(pc.inStock);
  } else {
    document.getElementById('pcFormTitle').textContent = 'Добавить новую сборку ПК';
    document.getElementById('pcWarranty').value = '24 мес.';
    document.getElementById('pcStock').checked = true;
  }

  formModal.classList.add('open');
  document.body.classList.add('modal-open');
}

pcForm.addEventListener('submit', (e) => {
  e.preventDefault();
  clearFormErrors();

  const name = document.getElementById('pcName').value.trim();
  const priceRaw = document.getElementById('pcPrice').value.trim();
  const image = document.getElementById('pcImage').value.trim();
  const cpu = document.getElementById('pcCpu').value.trim();
  const gpu = document.getElementById('pcGpu').value.trim();
  const ram = document.getElementById('pcRam').value.trim();
  const storage = document.getElementById('pcStorage').value.trim();

  let hasError = false;
  if (name.length < 2) {
    setFieldError('pcName', 'Введите название сборки.');
    hasError = true;
  }
  if (!validatePrice(priceRaw)) {
    setFieldError('pcPrice', HINTS.price);
    hasError = true;
  }
  if (!validateImageUrl(image)) {
    setFieldError('pcImage', HINTS.imageUrl);
    hasError = true;
  }
  if (cpu.length < 2) {
    setFieldError('pcCpu', 'Укажите процессор.');
    hasError = true;
  }
  if (gpu.length < 2) {
    setFieldError('pcGpu', 'Укажите видеокарту.');
    hasError = true;
  }
  if (ram.length < 2) {
    setFieldError('pcRam', 'Укажите объём ОЗУ.');
    hasError = true;
  }
  if (storage.length < 2) {
    setFieldError('pcStorage', 'Укажите накопитель.');
    hasError = true;
  }

  if (hasError) {
    const panel = formModal.querySelector('.modal-panel');
    panel.classList.remove('shake');
    void panel.offsetWidth;
    panel.classList.add('shake');
    return;
  }

  const priceKgs = Number(priceRaw.replace(/\s+/g, ''));
  const nextPc = {
    id: editingId !== null ? editingId : Date.now(),
    name,
    category: document.getElementById('pcCategory').value,
    image: image || DEFAULT_IMG,
    priceKgs,
    priceUsd: Math.round(priceKgs / usdRate),
    inStock: document.getElementById('pcStock').checked,
    warranty: document.getElementById('pcWarranty').value.trim() || '24 мес.',
    description:
      document.getElementById('pcDesc').value.trim() ||
      'Индивидуальная сборка с полной проверкой совместимости и стресс-тестом.',
    specs: {
      cpu,
      gpu,
      ram,
      storage,
      cooling: document.getElementById('pcCooling').value,
    },
  };

  if (editingId !== null) {
    pcs = pcs.map((item) => (item.id === editingId ? nextPc : item));
    showToast(`Сборка «${nextPc.name}» обновлена`, 'success');
  } else {
    pcs = [nextPc, ...pcs];
    showToast(`Сборка «${nextPc.name}» добавлена`, 'success');
  }

  writeStorage(STORAGE_KEYS.pcs, pcs);
  closeModals();
  renderGallery();
});

async function loadPcs(forceReset = false) {
  stateEl.innerHTML = '';
  renderSkeletonCards(galleryEl, 6);
  try {
    if (!forceReset) {
      const cached = readStorage(STORAGE_KEYS.pcs, null);
      if (Array.isArray(cached) && cached.length > 0) {
        pcs = cached;
        renderGallery();
        return;
      }
    }
    const data = await fetchLocalPcs();
    pcs = data;
    writeStorage(STORAGE_KEYS.pcs, pcs);
    renderGallery();
    if (forceReset) showToast('Каталог восстановлен из pcs.json', 'info');
  } catch (err) {
    galleryEl.innerHTML = '';
    stateEl.innerHTML = `
      <div class="state-box error">
        <h3>Ошибка загрузки каталога</h3>
        <p>${escapeHtml(err.message)}</p>
        <button type="button" class="btn btn-primary" id="retryPcsBtn">Повторить попытку</button>
      </div>
    `;
    document.getElementById('retryPcsBtn').addEventListener('click', () => loadPcs(true));
  }
}

// События интерфейса
document.getElementById('addPcBtn').addEventListener('click', () => openForm(null));
document.getElementById('resetPcsBtn').addEventListener('click', () => loadPcs(true));
searchEl.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderGallery();
});
sortEl.addEventListener('change', (e) => {
  sortBy = e.target.value;
  renderGallery();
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

renderTabs();
loadPcs(false);
fetchUsdRate()
  .then((info) => {
    usdRate = info.rate;
    if (pcs.length > 0) renderGallery();
  })
  .catch(() => {
    // Используем резервный курс молча на главной
  });
