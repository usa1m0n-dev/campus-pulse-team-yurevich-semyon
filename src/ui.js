import { COVERS } from './config.js';
export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
export function button(label, handler, className = 'secondary') {
  const node = el('button', label, className); node.type = 'button'; node.addEventListener('click', handler); return node;
}
export function dateText(iso) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', year: 'numeric' }).format(new Date(iso));
}
export function errorText(error) {
  const message = error?.message || '';
  if (/Invalid login credentials/i.test(message)) return 'Неверный email или пароль.';
  if (/Email not confirmed/i.test(message)) return 'Подтвердите email по ссылке из письма.';
  if (/already registered/i.test(message)) return 'Этот email уже зарегистрирован. Попробуйте войти.';
  if (/fetch|network|load failed/i.test(message) || !navigator.onLine) return 'Не удалось связаться с сервером. Проверьте интернет и повторите попытку.';
  if (/rate limit/i.test(message)) return 'Слишком много попыток. Подождите немного.';
  if (/row-level security|permission denied/i.test(message)) return 'Действие недоступно для текущего аккаунта.';
  return message || 'Не удалось выполнить действие. Повторите попытку.';
}
export function card(event, onOpen, status) {
  const node = el('article', undefined, 'event-card');
  const cover = el('div', undefined, `cover cover-${Object.hasOwn(COVERS, event.cover_style) ? event.cover_style : 'mint'}`);
  cover.setAttribute('aria-hidden', 'true');
  cover.append(el('span', event.category, 'cover-category'), el('span', { 'Учёба': 'Aa', 'Спорт': '◉', 'Культура': '✳', 'Технологии': '{ }', 'Карьера': '↗', 'Досуг': '☺' }[event.category] || '✳', 'cover-symbol'));
  const content = el('div', undefined, 'card-content');
  if (status) content.append(el('span', status, `badge status-${event.status}`));
  const heading = el('h3'); heading.append(button(event.title, () => onOpen(event.id), 'card-title'));
  content.append(el('p', dateText(event.starts_at), 'event-date'), heading, el('p', event.location, 'location'));
  node.append(cover, content); return node;
}
