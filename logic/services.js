import { fetchLocalServices, readStorage, STORAGE_KEYS, writeStorage } from './api.js';
import { mountChrome, showToast } from './common.js';
import { escapeHtml, HINTS, validateEmail, validateFio, validatePhone } from './validation.js';

mountChrome('services');

const gridEl = document.getElementById('servicesGrid');
const modal = document.getElementById('serviceModal');
const form = document.getElementById('serviceForm');
const successBox = document.getElementById('serviceSuccess');
let currentServiceTitle = '';

function closeModal() {
  modal.classList.remove('open');
  if (!document.querySelector('.drawer-overlay.open')) {
    document.body.classList.remove('modal-open');
  }
}

function openOrder(title) {
  currentServiceTitle = title;
  document.getElementById('serviceModalTitle').textContent = title;
  form.reset();
  form.style.display = 'flex';
  successBox.style.display = 'none';
  form.querySelectorAll('input').forEach((i) => i.classList.remove('valid', 'invalid'));
  form.querySelectorAll('.field-error').forEach((e) => (e.textContent = ''));
  modal.classList.add('open');
  document.body.classList.add('modal-open');
}

function validateInput(id, validator, hint) {
  const input = document.getElementById(id);
  const err = document.getElementById(`${id}Error`);
  const ok = validator(input.value);
  input.classList.toggle('valid', ok);
  input.classList.toggle('invalid', !ok);
  err.textContent = ok ? '' : hint;
  return ok;
}

['sFio', 'sPhone', 'sEmail'].forEach((id) => {
  document.getElementById(id).addEventListener('input', () => {
    if (id === 'sFio') validateInput(id, validateFio, HINTS.fio);
    if (id === 'sPhone') validateInput(id, validatePhone, HINTS.phone);
    if (id === 'sEmail') validateInput(id, validateEmail, HINTS.email);
  });
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const ok1 = validateInput('sFio', validateFio, HINTS.fio);
  const ok2 = validateInput('sPhone', validatePhone, HINTS.phone);
  const ok3 = validateInput('sEmail', validateEmail, HINTS.email);
  if (!ok1 || !ok2 || !ok3) {
    const panel = modal.querySelector('.modal-panel');
    panel.classList.remove('shake');
    void panel.offsetWidth;
    panel.classList.add('shake');
    return;
  }

  const list = readStorage(STORAGE_KEYS.inquiries, []);
  list.unshift({
    id: Date.now(),
    fio: document.getElementById('sFio').value.trim(),
    phone: document.getElementById('sPhone').value.trim(),
    email: document.getElementById('sEmail').value.trim(),
    message:
      document.getElementById('sComment').value.trim() || `Заявка на услугу: ${currentServiceTitle}`,
    serviceTitle: currentServiceTitle,
    createdAt: new Date().toLocaleDateString('ru-RU'),
  });
  writeStorage(STORAGE_KEYS.inquiries, list);

  form.style.display = 'none';
  successBox.style.display = 'block';
  showToast('Заявка на услугу принята', 'success');
});

async function loadServices() {
  gridEl.innerHTML = Array.from({ length: 6 })
    .map(() => `<div class="service-card skeleton" style="height:220px;"></div>`)
    .join('');
  try {
    const services = await fetchLocalServices();
    gridEl.innerHTML = services
      .map(
        (s, idx) => `
        <article class="service-card card-reveal" style="animation-delay:${idx * 55}ms;">
          <div class="service-top">
            <h2 class="service-title">${escapeHtml(s.index)}. ${escapeHtml(s.title)}</h2>
            <span class="service-price">${escapeHtml(s.priceLabel)}</span>
          </div>
          <p class="service-desc">${escapeHtml(s.summary)}</p>
          <ul class="service-list">
            ${s.includes.map((point) => `<li><span class="service-dot">✓</span><span>${escapeHtml(point)}</span></li>`).join('')}
          </ul>
          <div class="service-bottom">
            <span class="service-duration">Срок: ${escapeHtml(s.duration)}</span>
            <button type="button" class="text-link-btn" data-order="${escapeHtml(s.title)}">
              Оставить заявку →
            </button>
          </div>
        </article>`,
      )
      .join('');

    gridEl.querySelectorAll('[data-order]').forEach((btn) => {
      btn.addEventListener('click', () => openOrder(btn.getAttribute('data-order')));
    });
  } catch (err) {
    gridEl.innerHTML = `
      <div class="state-box error" style="grid-column:1 / -1;">
        <h3>Ошибка загрузки услуг</h3>
        <p>${escapeHtml(err.message)}</p>
        <button type="button" class="btn btn-primary" id="retryServicesBtn">Повторить</button>
      </div>
    `;
    document.getElementById('retryServicesBtn').addEventListener('click', loadServices);
  }
}

document.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', closeModal));
modal.addEventListener('click', (e) => {
  if (e.target === modal) closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

loadServices();
