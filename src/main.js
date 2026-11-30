import './style.css';
import { configured } from './supabase.js';
import { watchSession, authenticate, signOut } from './auth.js';
import * as api from './api.js';
import { CATEGORIES, COVERS, STATUSES } from './config.js';
import { localInput, validateEvent, filterEvents } from './validation.js';
import { el, button, card, dateText, errorText } from './ui.js';
import { participantsSection } from './participants.js';

const $ = selector => document.querySelector(selector);
const modal = $('#modal');
const body = $('#modal-body');
let session = null, sessionKnown = false, view = 'catalog', events = [], loadVersion = 0, accountVersion = 0, dialogVersion = 0;
let toastTimer;
let catalogReady = false;
function toast(message) { $('#toast').textContent = message; $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 6000); }
function close() { dialogVersion++; modal.close(); body.replaceChildren(); }
function open(title) { dialogVersion++; body.replaceChildren(el('h2', title)); if (!modal.open) modal.showModal(); return dialogVersion; }
$('#close-modal').onclick = close;
modal.addEventListener('cancel', event => { event.preventDefault(); close(); });
modal.addEventListener('click', event => { if (event.target === modal) { const r = modal.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close(); } });
for (const category of CATEGORIES) $('#category-filter').append(new Option(category, category));
function renderSession() {
  const target = $('#session'); target.replaceChildren();
  $('#mine-tab').hidden = $('#create-event').hidden = !sessionKnown || !session;
  if (!sessionKnown) { target.textContent = 'Проверяем сессию…'; return; }
  if (!session) { target.append(button('Войти', () => authDialog(), 'secondary small')); return; }
  const email = el('span', session.user.email, 'account-email'); email.title = session.user.email;
  const logout = button('Выйти', async () => {
    logout.disabled = true;
    try { await signOut(); } catch (error) { toast(errorText(error)); logout.disabled = false; }
  }, 'text-button');
  target.append(email, logout);
}
function switchView(next) {
  view = next;
  $('#section-title').textContent = view === 'mine' ? 'Мои события' : 'Афиша событий';
  $('#catalog-tab').classList.toggle('active', view === 'catalog');
  $('#mine-tab').classList.toggle('active', view === 'mine');
  // Mine initially includes every status and all dates.
  $('#future').checked = view !== 'mine';
  loadEvents();
}
$('#catalog-tab').onclick = () => switchView('catalog');
$('#mine-tab').onclick = () => { if (sessionKnown && session) switchView('mine'); };
$('#create-event').onclick = () => editDialog();
$('#filters').onsubmit = event => event.preventDefault();
$('#filters').addEventListener('input', renderEvents);
function renderEvents() {
  if (!catalogReady) return;
  const filtered = filterEvents(events, { search: $('#search').value, category: $('#category-filter').value, sort: $('#sort').value, future: $('#future').checked });
  $('#events').replaceChildren(...filtered.map(event => card(event, detailDialog, view === 'mine' ? STATUSES[event.status] : null)));
  $('#result-count').textContent = `Найдено: ${filtered.length}`;
  $('#catalog-status').replaceChildren();
  if (!filtered.length) $('#catalog-status').append(el('div', 'Пока ничего не найдено. Измените фильтры или создайте первое событие.', 'empty-state'));
}
async function loadEvents() {
  const version = ++loadVersion;
  catalogReady = false;
  events = []; $('#events').replaceChildren(); $('#result-count').textContent = '';
  $('#catalog-status').replaceChildren(el('div', 'Загружаем события…', 'empty-state'));
  try {
    const data = await api.listEvents(view === 'mine' ? session?.user.id : null);
    if (version !== loadVersion) return;
    events = data; catalogReady = true; renderEvents();
  } catch (error) {
    if (version !== loadVersion) return;
    const box = el('div', undefined, 'empty-state');
    box.append(el('h3', configured ? 'Не удалось загрузить события' : 'Подключим твой кампус?'), el('p', errorText(error)), button('Повторить', loadEvents));
    $('#catalog-status').replaceChildren(box);
  }
}
function field(form, label, name, type = 'text', value = '', choices) {
  const wrapper = el('label', label, 'field');
  let input;
  if (choices) { input = el('select'); for (const [key, text] of Object.entries(choices)) input.append(new Option(text, key)); }
  else input = el(type === 'textarea' ? 'textarea' : 'input');
  if (!choices && type !== 'textarea') input.type = type;
  input.name = name; input.required = true; input.value = value;
  wrapper.append(input); form.append(wrapper); return input;
}
function authDialog(mode = 'signin') {
  const version = open(mode === 'signup' ? 'Создать аккаунт' : 'С возвращением');
  const form = el('form', undefined, 'form');
  const email = field(form, 'Email', 'email', 'email'); email.autocomplete = 'email';
  const password = field(form, 'Пароль', 'password', 'password'); password.minLength = 6; password.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  const note = el('p', 'Минимум 6 символов. Для регистрации может потребоваться подтверждение email.', 'muted');
  const feedback = el('p', '', 'form-feedback'); feedback.setAttribute('role', 'status');
  const submit = el('button', mode === 'signup' ? 'Зарегистрироваться' : 'Войти', 'primary'); submit.type = 'submit';
  form.append(note, feedback, submit);
  form.onsubmit = async event => {
    event.preventDefault(); submit.disabled = true; feedback.textContent = 'Подождите…';
    try {
      const data = await authenticate(mode, email.value.trim(), password.value);
      if (version !== dialogVersion) return;
      if (data.session) { close(); toast('Вы вошли в аккаунт.'); }
      else { feedback.textContent = 'Проверьте почту: откройте ссылку для подтверждения email, затем войдите. Если письмо не пришло, проверьте спам.'; submit.disabled = false; }
    } catch (error) { if (version === dialogVersion) { feedback.textContent = errorText(error); submit.disabled = false; } }
  };
  body.append(form, button(mode === 'signup' ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться', () => authDialog(mode === 'signup' ? 'signin' : 'signup'), 'text-button'));
}
async function detailDialog(id) {
  const version = open('Подробности события');
  const account = accountVersion;
  body.append(el('p', 'Загружаем подробности…'));
  try {
    const event = await api.getEvent(id);
    const [count, joined] = await Promise.all([api.countMembers(id), session ? api.membership(id, session.user.id) : false]);
    if (version !== dialogVersion || account !== accountVersion) return;
    body.replaceChildren(el('span', `${event.category} · ${STATUSES[event.status]}`, 'badge'), el('h2', event.title), el('p', dateText(event.starts_at), 'event-date'), el('p', event.location, 'location'), el('p', event.description, 'description'), el('p', `Участников: ${count}`, 'member-count'));
    const feedback = el('p', '', 'form-feedback'); feedback.setAttribute('role', 'status');
    if (!sessionKnown) body.append(el('p', 'Проверяем сессию…'));
    else if (!session) body.append(el('p', 'Войдите, чтобы записаться на событие.'), button('Войти', () => authDialog(), 'primary'));
    else {
      const eligible = event.status === 'published' && new Date(event.starts_at).getTime() > Date.now();
      if (joined) body.append(el('p', 'Вы записаны', 'joined'));
      const action = button(joined ? 'Отменить запись' : 'Записаться', async () => {
        action.disabled = true; feedback.textContent = 'Обновляем запись…';
        try {
          const userId = session.user.id;
          await (joined ? api.leaveEvent(id, userId) : api.joinEvent(id, userId));
          if (version !== dialogVersion || account !== accountVersion) return;
          await detailDialog(id); toast(joined ? 'Запись отменена.' : 'Вы записались на событие.');
        } catch (error) { if (version === dialogVersion) { feedback.textContent = errorText(error); action.disabled = false; } }
      }, 'primary');
      action.disabled = !joined && !eligible;
      body.append(action);
      if (!joined && !eligible) body.append(el('p', 'Запись закрыта: событие уже началось или не опубликовано.', 'muted'));
      if (event.creator_id === session.user.id) {
        body.append(el('hr'), button('Редактировать событие', () => editDialog(event)), button('Удалить', () => confirmDelete(event), 'danger'));
        body.append(participantsSection(
          offset => api.listParticipants(id, offset),
          () => version === dialogVersion && account === accountVersion,
        ));
      }
    }
    body.append(feedback);
  } catch (error) {
    if (version === dialogVersion && account === accountVersion) body.replaceChildren(el('h2', 'Событие недоступно'), el('p', errorText(error)), button('Повторить', () => detailDialog(id)));
  }
}
function editDialog(original = null) {
  if (!sessionKnown || !session) return;
  const version = open(original ? 'Редактировать событие' : 'Новое событие');
  const account = accountVersion, userId = session.user.id;
  const form = el('form', undefined, 'form');
  const title = field(form, 'Название · 5–80 символов', 'title', 'text', original?.title); title.minLength = 5; title.maxLength = 80;
  const description = field(form, 'Описание · 15–600 символов', 'description', 'textarea', original?.description); description.minLength = 15; description.maxLength = 600; description.rows = 4;
  field(form, 'Категория', 'category', 'text', original?.category || CATEGORIES[0], Object.fromEntries(CATEGORIES.map(c => [c, c])));
  field(form, 'Дата и время · ваш часовой пояс', 'starts_at', 'datetime-local', original ? localInput(original.starts_at) : '');
  field(form, 'Место', 'location', 'text', original?.location);
  field(form, 'Оформление карточки', 'cover_style', 'text', original?.cover_style || 'mint', COVERS);
  field(form, 'Статус', 'status', 'text', original?.status || 'published', STATUSES);
  const feedback = el('p', '', 'form-feedback'); feedback.setAttribute('role', 'status');
  const submit = el('button', 'Сохранить событие', 'primary'); submit.type = 'submit'; form.append(feedback, submit);
  form.onsubmit = async event => {
    event.preventDefault(); submit.disabled = true;
    try {
      const values = validateEvent(Object.fromEntries(new FormData(form)), original);
      feedback.textContent = 'Сохраняем…';
      await api.saveEvent(values, original?.id, userId);
      if (account !== accountVersion || version !== dialogVersion) return;
      close(); toast('Событие сохранено.'); await loadEvents();
    } catch (error) { if (version === dialogVersion) { feedback.textContent = errorText(error); submit.disabled = false; } }
  };
  body.append(form);
}
function confirmDelete(event) {
  const version = open('Удалить событие?');
  const account = accountVersion, userId = session.user.id;
  body.append(el('p', `«${event.title}» и все записи участников будут удалены. Это действие нельзя отменить.`));
  const feedback = el('p', '', 'form-feedback');
  const remove = button('Удалить событие', async () => {
    remove.disabled = true;
    try {
      await api.deleteEvent(event.id, userId);
      if (version !== dialogVersion || account !== accountVersion) return;
      close(); toast('Событие удалено.'); await loadEvents();
    } catch (error) { if (version === dialogVersion) { feedback.textContent = errorText(error); remove.disabled = false; } }
  }, 'danger');
  body.append(remove, button('Оставить событие', () => detailDialog(event.id)), feedback);
}
function onSession(next) {
  const changed = session?.user.id !== next?.user.id;
  session = next; sessionKnown = true;
  if (changed) { accountVersion++; close(); events = []; if (!session && view === 'mine') { switchView('catalog'); } else loadEvents(); }
  renderSession();
}
loadEvents();
if (configured) watchSession(onSession, error => { sessionKnown = true; renderSession(); toast(errorText(error)); }).catch(error => { sessionKnown = true; renderSession(); toast(errorText(error)); });
else { sessionKnown = true; renderSession(); }
