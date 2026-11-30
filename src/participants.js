import { el, button, dateText, errorText } from './ui.js';

// The caller supplies the owner-scoped API and a session/dialog lifetime guard.
export function participantsSection(loadPage, isCurrent) {
  const section = el('section', undefined, 'participants');
  section.setAttribute('aria-label', 'Список участников');
  const heading = el('h3', 'Список участников');
  const status = el('p', '', 'muted');
  status.setAttribute('role', 'status');
  const list = el('ol', undefined, 'participants-list');
  const more = button('Показать ещё', () => load(false));
  const refresh = button('Показать участников', () => load(true));
  const controls = el('div', undefined, 'participants-controls');
  controls.append(refresh, more);
  more.hidden = true;
  let offset = 0, loaded = false, busy = false, hasMore = false;

  async function load(reset) {
    if (busy || !isCurrent()) return;
    busy = true;
    refresh.disabled = more.disabled = true;
    status.textContent = 'Загружаем участников…';
    try {
      const page = await loadPage(reset ? 0 : offset);
      if (!isCurrent()) return;
      if (reset) { list.replaceChildren(); offset = 0; }
      for (const member of page.rows) {
        const row = el('li', undefined, 'participant');
        row.append(el('span', member.email, 'participant-email'),
          el('span', `Записался: ${dateText(member.joined_at)}`, 'muted'));
        list.append(row);
      }
      offset += page.rows.length;
      loaded = true;
      hasMore = page.hasMore;
      more.hidden = !hasMore;
      refresh.textContent = 'Обновить список';
      status.textContent = offset ? `Показано участников: ${offset}${hasMore ? '. Есть ещё.' : ''}` : 'Пока никто не записался.';
    } catch (error) {
      if (!isCurrent()) return;
      status.textContent = errorText(error);
      // Keep already-loaded rows and offset so a failed next page can be retried.
      refresh.textContent = loaded ? 'Обновить список' : 'Повторить';
      more.hidden = !hasMore;
    } finally {
      busy = false;
      if (isCurrent()) refresh.disabled = more.disabled = false;
    }
  }

  section.append(heading, el('p', 'Email и время записи видны только автору этого события.', 'muted'), controls, status, list);
  return section;
}
