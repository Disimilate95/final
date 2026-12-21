// Регулярные выражения для проверки всех форм проекта
export const REGEX = {
  // 2–3 слова с заглавной буквы (кириллица или латиница), допускается дефис
  fio: /^\p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)?(?:\s\p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)?){1,2}$/u,
  // Номер телефона в формате +996 XXX XXX XXX
  phone: /^\+996[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{3}$/,
  // Email адрес
  email: /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/,
  // HTTP/HTTPS или локальный путь /media/images/... (или пусто)
  imageUrl: /^(?:$|\/[A-Za-z0-9/_.-]+|https?:\/\/[^\s/$.?#].[^\s]*)$/i,
  // Положительное целое число (цена в сомах)
  price: /^[1-9]\d{2,7}$/,
  // Сообщение длиной от 10 до 500 символов
  message: /^[\s\S]{10,500}$/,
};

export const HINTS = {
  fio: 'Введите 2–3 слова с заглавной буквы, только буквы (например: Иванов Иван).',
  phone: 'Формат: +996 XXX XXX XXX (например: +996 559 646 063).',
  email: 'Введите корректный email (например: name@example.com).',
  imageUrl: 'Укажите корректную ссылку http(s)://... или оставьте поле пустым.',
  price: 'Укажите целое число от 100 до 99 999 999.',
  message: 'Введите сообщение от 10 до 500 символов.',
};

export function validateFio(value) {
  return REGEX.fio.test(String(value || '').trim());
}

export function validatePhone(value) {
  return REGEX.phone.test(String(value || '').trim());
}

export function validateEmail(value) {
  return REGEX.email.test(String(value || '').trim());
}

export function validateImageUrl(value) {
  return REGEX.imageUrl.test(String(value || '').trim());
}

export function validatePrice(value) {
  return REGEX.price.test(String(value || '').replace(/\s+/g, ''));
}

export function validateMessage(value) {
  return REGEX.message.test(String(value || '').trim());
}

export function formatKgs(amount) {
  return `${Math.round(Number(amount) || 0).toLocaleString('ru-RU')} сом`;
}

export function formatUsd(amount) {
  return `$${Math.round(Number(amount) || 0).toLocaleString('en-US')}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
