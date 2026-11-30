# Текущее состояние Campus Pulse

Обновлено 30 ноября 2026.

- [Публичный сайт](https://usa1m0n-dev.github.io/campus-pulse-team-yurevich-semyon/)
- [GitHub](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon)
- [Деплой](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/actions/runs/46367058579): build/deploy success.
- 6 Issues, содержательные PR #7–10 и реальный merge conflict опубликованы.
- Supabase schema/RLS/002 настроены. 4 события и 1 запись сохранены, пять проверок true.
- Дополнение 003 применено с подтверждением владельца: список email и времени записи доступен автору события через отдельный RPC. Гостевой EXECUTE закрыт; прямые политики записей остаются прежними. В подробностях своего события нажмите «Показать участников»; доступны обновление и следующие страницы.
- Два подтверждённых аккаунта созданы владельцем; пароли агенту не передавались.
- Email/Password и Confirm email включены.
- Site URL: https://usa1m0n-dev.github.io/campus-pulse-team-yurevich-semyon/
- Redirect URLs: https://usa1m0n-dev.github.io/campus-pulse-team-yurevich-semyon/, http://127.0.0.1:5173/, http://localhost:5173/.
- .env.local заполнен публичным ключом и URL, игнорируется Git.

Сайт работает без запуска локального сервера. Нажмите «Войти» и используйте один из созданных email-аккаунтов. Пароль базы данных здесь не используется.

Для локальной разработки: npm ci, заполнить .env.local по примеру, npm run dev. SQL в уже настроенном проекте повторно не запускать.

Остались полные ручные действия A/B, email-подтверждение с Pages, другое физическое устройство и независимое review. Эти результаты не имитируются; см. TEST_REPORT.md и PERSONAL_REPORT.md.
