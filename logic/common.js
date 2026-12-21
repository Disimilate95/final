import { DEFAULT_USD_TO_KGS, readStorage, STORAGE_KEYS, writeStorage } from './api.js';
import { escapeHtml, formatKgs, formatUsd } from './validation.js';

const ICONS = {
  sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
  moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
  bag: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
};

const NAV_ITEMS = [
  { id: 'home', label: 'Главная', href: '/index.html' },
  { id: 'components', label: 'Комплектующие', href: '/layouts/components.html' },
  { id: 'services', label: 'Услуги', href: '/layouts/services.html' },
  { id: 'about', label: 'О нас', href: '/layouts/about.html' },
  { id: 'contacts', label: 'Контакты', href: '/layouts/contacts.html' },
];

export function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.theme);
  if (saved === 'dark') {
    document.body.classList.add('dark');
  }
}

export function getCart() {
  return readStorage(STORAGE_KEYS.cart, []);
}

export function saveCart(items) {
  writeStorage(STORAGE_KEYS.cart, items);
  updateCartBadge();
}

export function addToCart(entry) {
  const cart = getCart();
  const existing = cart.find((item) => item.key === entry.key);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ ...entry, quantity: 1 });
  }
  saveCart(cart);
  showToast(`«${entry.title}» добавлен в корзину`, 'success');
}

function updateCartBadge() {
  const count = getCart().reduce((sum, item) => sum + item.quantity, 0);
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = String(count);
  });
}

export function showToast(message, tone = 'info') {
  let stack = document.getElementById('toastStack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toastStack';
    stack.className = 'toast-stack';
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  stack.appendChild(el);
  while (stack.children.length > 3) {
    stack.removeChild(stack.firstChild);
  }
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'opacity 220ms ease, transform 220ms ease';
    setTimeout(() => el.remove(), 240);
  }, 3200);
}

export function showConfirm({ title, description, onConfirm }) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay open';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `
    <div class="modal-panel compact modal-pad">
      <div class="modal-head">
        <h3>${escapeHtml(title)}</h3>
        <button type="button" class="modal-close" data-cancel aria-label="Закрыть">&times;</button>
      </div>
      <p style="margin-top:16px;font-size:14px;color:var(--ink-muted);line-height:1.55;">
        ${escapeHtml(description)}
      </p>
      <div class="modal-actions">
        <button type="button" class="btn btn-outline" data-cancel>Отмена</button>
        <button type="button" class="btn btn-danger" data-ok>Удалить</button>
      </div>
    </div>
  `;

  const close = () => {
    document.removeEventListener('keydown', onEsc);
    overlay.remove();
    if (!document.querySelector('.modal-overlay.open, .drawer-overlay.open')) {
      document.body.classList.remove('modal-open');
    }
  };
  const onEsc = (e) => {
    if (e.key === 'Escape') close();
  };

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  overlay.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', close));
  overlay.querySelector('[data-ok]').addEventListener('click', () => {
    close();
    onConfirm();
  });

  document.addEventListener('keydown', onEsc);
  document.body.classList.add('modal-open');
  document.body.appendChild(overlay);
}

export function mountChrome(activePage) {
  initTheme();

  // Header
  const headerMount = document.getElementById('siteHeader');
  if (headerMount) {
    const isDark = document.body.classList.contains('dark');
    headerMount.className = 'navbar';
    headerMount.innerHTML = `
      <div class="container navbar-inner">
        <a href="/index.html" class="brand">Polosin Tech</a>
        <ul class="nav-links" aria-label="Основная навигация">
          ${NAV_ITEMS.map(
            (item) => `
            <li>
              <a href="${item.href}" class="nav-link ${item.id === activePage ? 'active' : ''}">
                ${item.label}
              </a>
            </li>`,
          ).join('')}
        </ul>
        <div class="nav-actions">
          <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Переключить тему" title="Переключить тему">
            <span id="themeIcon" style="display:flex;">${isDark ? ICONS.sun : ICONS.moon}</span>
          </button>
          <button type="button" class="btn btn-primary" id="openCartBtn">
            ${ICONS.bag}
            <span>Корзина</span>
            <span class="cart-count" data-cart-count>0</span>
          </button>
          <button type="button" class="icon-btn burger-btn" id="burgerBtn" aria-label="Открыть меню" aria-expanded="false">
            ${ICONS.menu}
          </button>
        </div>
      </div>
      <div class="mobile-menu" id="mobileMenu">
        <ul class="mobile-nav-list">
          ${NAV_ITEMS.map(
            (item) => `
            <li>
              <a href="${item.href}" class="${item.id === activePage ? 'active' : ''}">
                ${item.label}
              </a>
            </li>`,
          ).join('')}
        </ul>
      </div>
    `;

    const themeBtn = document.getElementById('themeToggleBtn');
    const themeIcon = document.getElementById('themeIcon');
    themeBtn.addEventListener('click', () => {
      document.body.classList.toggle('dark');
      const nowDark = document.body.classList.contains('dark');
      localStorage.setItem(STORAGE_KEYS.theme, nowDark ? 'dark' : 'light');
      themeIcon.innerHTML = nowDark ? ICONS.sun : ICONS.moon;
      themeIcon.classList.remove('spin-once');
      void themeIcon.offsetWidth;
      themeIcon.classList.add('spin-once');
    });

    const burgerBtn = document.getElementById('burgerBtn');
    const mobileMenu = document.getElementById('mobileMenu');
    burgerBtn.addEventListener('click', () => {
      const open = mobileMenu.classList.toggle('open');
      burgerBtn.setAttribute('aria-expanded', String(open));
      burgerBtn.innerHTML = open ? ICONS.close : ICONS.menu;
    });

    document.getElementById('openCartBtn').addEventListener('click', openCartDrawer);
  }

  // Footer
  const footerMount = document.getElementById('siteFooter');
  if (footerMount) {
    footerMount.className = 'footer';
    footerMount.innerHTML = `
      <div class="container footer-inner">
        <div>
          <p class="brand">Polosin Tech</p>
          <p class="footer-meta">Полосин Богдан · Группа IT-126 · Кыргызстан, г. Токмок · 2026</p>
        </div>
        <nav class="footer-links" aria-label="Навигация в подвале">
          ${NAV_ITEMS.map((item) => `<a href="${item.href}">${item.label}</a>`).join('')}
        </nav>
      </div>
    `;
  }

  // Shared Cart Drawer markup
  if (!document.getElementById('cartDrawer')) {
    const drawer = document.createElement('div');
    drawer.id = 'cartDrawer';
    drawer.className = 'drawer-overlay';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.innerHTML = `
      <aside class="drawer-panel">
        <div class="drawer-head">
          <div>
            <h3>Корзина</h3>
            <p class="card-meta" id="cartHeadCount">0 шт.</p>
          </div>
          <button type="button" class="modal-close" id="closeCartBtn" aria-label="Закрыть корзину">&times;</button>
        </div>
        <div class="drawer-body" id="cartBody"></div>
        <div class="drawer-foot" id="cartFoot"></div>
      </aside>
    `;
    drawer.addEventListener('click', (e) => {
      if (e.target === drawer) closeCartDrawer();
    });
    document.body.appendChild(drawer);
    document.getElementById('closeCartBtn').addEventListener('click', closeCartDrawer);
  }

  updateCartBadge();
}

function renderCartDrawer(confirmedOrder = null) {
  const body = document.getElementById('cartBody');
  const foot = document.getElementById('cartFoot');
  const headCount = document.getElementById('cartHeadCount');
  const cart = getCart();
  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
  const storedRate = readStorage(STORAGE_KEYS.rate, { rate: DEFAULT_USD_TO_KGS });
  const usdRate = storedRate?.rate || DEFAULT_USD_TO_KGS;

  headCount.textContent = `${totalQty} шт. выбрано`;

  if (confirmedOrder !== null) {
    body.innerHTML = `
      <div style="text-align:center;padding:64px 12px;">
        <h3>Заказ #${confirmedOrder} оформлен</h3>
        <p style="margin-top:10px;font-size:14px;color:var(--ink-muted);">
          Мы получили заявку и свяжемся для подтверждения сборки и доставки по Кыргызстану.
        </p>
        <button type="button" class="btn btn-primary" style="margin-top:20px;" id="cartDoneBtn">
          Вернуться в каталог
        </button>
      </div>
    `;
    foot.innerHTML = '';
    document.getElementById('cartDoneBtn').addEventListener('click', closeCartDrawer);
    return;
  }

  if (cart.length === 0) {
    body.innerHTML = `
      <div style="text-align:center;padding:64px 12px;">
        <p style="font-weight:600;">Корзина пуста</p>
        <p style="margin-top:8px;font-size:13px;color:var(--ink-muted);">
          Добавьте готовую сборку ПК или детали из раздела «Комплектующие».
        </p>
      </div>
    `;
    foot.innerHTML = '';
    return;
  }

  body.innerHTML = cart
    .map(
      (item) => `
      <div class="cart-item">
        <div class="cart-thumb">
          <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" referrerpolicy="no-referrer" />
        </div>
        <div class="cart-info">
          <div class="cart-row">
            <span class="cart-title">${escapeHtml(item.title)}</span>
            <button type="button" class="modal-close" style="width:26px;height:26px;" data-remove="${escapeHtml(item.key)}" aria-label="Удалить">${ICONS.trash}</button>
          </div>
          <p class="card-meta">${escapeHtml(item.subtitle)}</p>
          <div class="cart-controls">
            <div class="qty-box">
              <button type="button" data-dec="${escapeHtml(item.key)}" aria-label="Уменьшить">−</button>
              <span>${item.quantity}</span>
              <button type="button" data-inc="${escapeHtml(item.key)}" aria-label="Увеличить">+</button>
            </div>
            <strong class="mono" style="font-size:13px;">${formatKgs(item.priceKgs * item.quantity)}</strong>
          </div>
        </div>
      </div>`,
    )
    .join('');

  const subtotalKgs = cart.reduce((sum, item) => sum + item.priceKgs * item.quantity, 0);
  foot.innerHTML = `
    <div>
      <div style="display:flex;justify-content:space-between;align-items:baseline;">
        <span style="font-size:14px;color:var(--ink-muted);">Итого</span>
        <strong class="mono" style="font-size:18px;">${formatKgs(subtotalKgs)}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink-soft);margin-top:4px;">
        <span>Оплата при получении</span>
        <span class="mono">≈ ${formatUsd(subtotalKgs / usdRate)}</span>
      </div>
    </div>
    <button type="button" class="btn btn-primary btn-full btn-lg" id="checkoutBtn">
      Оформить заказ
    </button>
  `;

  body.querySelectorAll('[data-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-inc');
      const next = getCart().map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
      saveCart(next);
      renderCartDrawer();
    });
  });

  body.querySelectorAll('[data-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-dec');
      const next = getCart()
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i) => i.quantity > 0);
      saveCart(next);
      renderCartDrawer();
    });
  });

  body.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-remove');
      const next = getCart().filter((i) => i.key !== key);
      saveCart(next);
      renderCartDrawer();
    });
  });

  document.getElementById('checkoutBtn').addEventListener('click', () => {
    const orderNumber = Math.floor(1000 + Math.random() * 8999);
    saveCart([]);
    renderCartDrawer(orderNumber);
    showToast(`Заказ #${orderNumber} успешно оформлен`, 'success');
  });
}

export function openCartDrawer() {
  const drawer = document.getElementById('cartDrawer');
  renderCartDrawer();
  drawer.classList.add('open');
  document.body.classList.add('modal-open');
}

export function closeCartDrawer() {
  const drawer = document.getElementById('cartDrawer');
  drawer.classList.remove('open');
  if (!document.querySelector('.modal-overlay.open')) {
    document.body.classList.remove('modal-open');
  }
}

export function renderSkeletonCards(container, count = 6) {
  container.innerHTML = Array.from({ length: count })
    .map(
      () => `
      <div class="card">
        <div class="skeleton skeleton-media"></div>
        <div class="skeleton-body">
          <div class="skeleton skeleton-line" style="width:45%;"></div>
          <div class="skeleton skeleton-line" style="width:75%;height:18px;"></div>
          <div class="skeleton skeleton-line" style="width:90%;"></div>
          <div style="display:flex;justify-content:space-between;margin-top:8px;">
            <div class="skeleton skeleton-line" style="width:32%;height:20px;"></div>
            <div class="skeleton skeleton-line" style="width:30%;height:34px;"></div>
          </div>
        </div>
      </div>`,
    )
    .join('');
}
