// Работа с локальным JSON API и внешним API курса валют USD -> KGS
export const STORAGE_KEYS = {
  pcs: 'polosin_tech_pcs_v3',
  components: 'polosin_tech_components_v2',
  cart: 'polosin_tech_cart_v2',
  inquiries: 'polosin_tech_inquiries_v2',
  theme: 'polosin_tech_theme_v2',
  currency: 'polosin_tech_currency_v2',
  rate: 'polosin_tech_usd_rate_v2',
};

export const DEFAULT_USD_TO_KGS = 87;

export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw.replaceAll('/src/assets/images/', '/media/images/'));
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Игнорируем ошибку переполнения localStorage
  }
}

export async function fetchLocalJson(url, errorLabel) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`${errorLabel} (код ${response.status})`);
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error(`Некорректный формат JSON: ${url}`);
  }
  return data;
}

export function fetchLocalPcs() {
  return fetchLocalJson('/data/pcs.json', 'Не удалось загрузить каталог ПК');
}

export function fetchLocalComponents() {
  return fetchLocalJson('/data/components.json', 'Не удалось загрузить комплектующие');
}

export function fetchLocalServices() {
  return fetchLocalJson('/data/services.json', 'Не удалось загрузить список услуг');
}

// Живой курс USD -> KGS с публичного API (без ключа)
export async function fetchUsdRate() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Ошибка API курса валют (код ${response.status})`);
    }
    const data = await response.json();
    const rate = data?.rates?.KGS;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
      throw new Error('Некорректный ответ API курса валют');
    }
    const info = {
      rate: Number(rate.toFixed(2)),
      source: 'live',
      updatedAt: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    };
    writeStorage(STORAGE_KEYS.rate, info);
    return info;
  } finally {
    clearTimeout(timer);
  }
}
