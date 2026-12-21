import { readStorage, STORAGE_KEYS, writeStorage } from './api.js';
import { mountChrome, showConfirm, showToast } from './common.js';
import {
  escapeHtml,
  HINTS,
  validateEmail,
  validateFio,
  validateMessage,
  validatePhone,
} from './validation.js';

mountChrome('contacts');

const form = document.getElementById('contactForm');
const successEl = document.getElementById('contactSuccess');
const inquiriesWrap = document.getElementById('inquiriesSection');
const inquiriesGrid = document.getElementById('inquiriesGrid');
const inquiriesCount = document.getElementById('inquiriesCount');
const msgCount = document.getElementById('msgCount');

function checkField(inputId, validator, hint) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(`${inputId}Error`);
  const ok = validator(input.value);
  input.classList.toggle('valid', ok);
  input.classList.toggle('invalid', !ok);
  err.textContent = ok ? '' : hint;
  return ok;
}

const fieldConfigs = [
  { id: 'cFio', fn: validateFio, hint: HINTS.fio },
  { id: 'cPhone', fn: validatePhone, hint: HINTS.phone },
  { id: 'cEmail', fn: validateEmail, hint: HINTS.email },
  { id: 'cMessage', fn: validateMessage, hint: HINTS.message },
];

fieldConfigs.forEach((cfg) => {
  const input = document.getElementById(cfg.id);
  input.addEventListener('input', () => {
    checkField(cfg.id, cfg.fn, cfg.hint);
    if (cfg.id === 'cMessage') {
      msgCount.textContent = `${input.value.trim().length} / 500`;
    }
    successEl.style.display = 'none';
  });
});

function renderInquiries() {
  const list = readStorage(STORAGE_KEYS.inquiries, []);
  if (list.length === 0) {
    inquiriesWrap.style.display = 'none';
    return;
  }
  inquiriesWrap.style.display = 'block';
  inquiriesCount.textContent = String(list.length);
  inquiriesGrid.innerHTML = list
    .map(
      (entry) => `
      <article class="inquiry-card">
        <div style="min-width:0;">
          <h3 style="font-size:15px;">${escapeHtml(entry.fio)}</h3>
          <p class="inquiry-meta">${escapeHtml(entry.phone)} · ${escapeHtml(entry.email)}</p>
          ${entry.serviceTitle ? `<p class="inquiry-service">Услуга: ${escapeHtml(entry.serviceTitle)}</p>` : ''}
          <p class="inquiry-text">${escapeHtml(entry.message)}</p>
          <p class="inquiry-date">${escapeHtml(entry.createdAt)}</p>
        </div>
        <button type="button" class="btn btn-danger-outline btn-sm" data-del="${entry.id}">Удалить</button>
      </article>`,
    )
    .join('');

  inquiriesGrid.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-del'));
      showConfirm({
        title: 'Удалить обращение?',
        description: 'Запись будет удалена из списка обращений.',
        onConfirm: () => {
          const next = readStorage(STORAGE_KEYS.inquiries, []).filter((i) => i.id !== id);
          writeStorage(STORAGE_KEYS.inquiries, next);
          renderInquiries();
          showToast('Обращение удалено', 'info');
        },
      });
    });
  });
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const allOk = fieldConfigs.map((cfg) => checkField(cfg.id, cfg.fn, cfg.hint)).every(Boolean);

  if (!allOk) {
    const card = document.getElementById('contactFormCard');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
    successEl.style.display = 'none';
    return;
  }

  const list = readStorage(STORAGE_KEYS.inquiries, []);
  list.unshift({
    id: Date.now(),
    fio: document.getElementById('cFio').value.trim(),
    phone: document.getElementById('cPhone').value.trim(),
    email: document.getElementById('cEmail').value.trim(),
    message: document.getElementById('cMessage').value.trim(),
    createdAt: new Date().toLocaleDateString('ru-RU'),
  });
  writeStorage(STORAGE_KEYS.inquiries, list);

  form.reset();
  msgCount.textContent = '0 / 500';
  fieldConfigs.forEach((cfg) => {
    document.getElementById(cfg.id).classList.remove('valid', 'invalid');
  });
  successEl.style.display = 'block';
  renderInquiries();
  showToast('Форма успешно отправлена', 'success');
});

renderInquiries();
