# GitHub: фактическая работа

Автор: Юревич Семён (@usa1m0n-dev), с помощью Codex. [Публичный репозиторий](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon). Числовой номер не выдуман: владелец указал имя.

## Issues

- [#1: Каталог](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/issues/1), исполнитель usa1m0n-dev, критерии в Issue.
- [#2: Auth](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/issues/2), исполнитель usa1m0n-dev, критерии в Issue.
- [#3: CRUD](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/issues/3), исполнитель usa1m0n-dev, критерии в Issue.
- [#4: Запись и счётчик](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/issues/4), исполнитель usa1m0n-dev, критерии в Issue.
- [#5: RLS и миграция](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/issues/5), исполнитель usa1m0n-dev, критерии в Issue.
- [#6: CI и Pages](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/issues/6), исполнитель usa1m0n-dev, критерии в Issue.

## PR

- [#7: RLS и миграция](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/pull/7), feature/database; CI 46365729653 success до merge.
- [#8: интерфейс и валидация](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/pull/8), feature/catalog; CI 46365890931 success до merge.
- [#9: Supabase/Auth/CRUD/запись](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/pull/9), feature/auth-registrations; CI 46366088947 success до merge.
- [#10: Pages, отчёт и реальный конфликт](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/pull/10), feature/delivery; CI 46366903767 success до merge.

Исходная локальная реализация существовала до предоставления GitHub. Она перенесена реальными последовательными коммитами и PR в новый репозиторий. Даты не менялись; второй участник и независимый review не имитировались. Старые локальные коммиты сохранены в исходной папке. У публичных PR собственные реальные SHA.

Git push не имел сохранённой авторизации, поэтому код загружен подключённым GitHub API без извлечения токена. Публичные ветки скачаны git fetch для настоящего merge conflict.

[CONFLICT_LOG.md](CONFLICT_LOG.md) содержит общий коммит, реальные ветки, вывод git merge exit 1 и merge-коммит с двумя родителями. Это демонстрация одного автора. Для парного формата отдельные участники должны самостоятельно внести изменения.

Независимое review отсутствует; индивидуальный формат согласовать с преподавателем. В паре каждому нужны минимум 2 содержательных коммита, 1 закрытая Issue и 1 PR, с отзывом другого участника до merge. История, подготовленная агентом, не доказывает личный вклад студента. [Личный отчёт](PERSONAL_REPORT.md).

## Публикация

[Сайт](https://usa1m0n-dev.github.io/campus-pulse-team-yurevich-semyon/), [успешный deploy](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/actions/runs/46367058579). Build и deploy завершились success. Supabase Site URL и redirects согласованы с Pages. На сайте проверены каталог, RPC-счётчик и refresh. Последующий PR с доказательствами публикации меняет только документацию; он тоже проходит CI.
