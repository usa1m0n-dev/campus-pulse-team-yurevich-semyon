# Реальный учебный merge conflict

30 ноября 2026 года. Один автор с помощью Codex; не парная работа и не независимое review.

Общий коммит: [f7754d8ecb8121dc19a72382da898b5d2310a8b2](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/commit/f7754d8ecb8121dc19a72382da898b5d2310a8b2).

- training/conflict-a: [4baff7b1a4b5be7e5c7688619e5915adbd23b4b7](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/commit/4baff7b1a4b5be7e5c7688619e5915adbd23b4b7), Topic: student ideas.
- training/conflict-b: [30ef67cf8bec9c646b1f961cee0025041eeab7d5](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/commit/30ef67cf8bec9c646b1f961cee0025041eeab7d5), Topic: campus events.

Две ветки меняют одну строку docs/conflict-practice.txt. Git fetch скачал реальные refs. В отдельном worktree выполнен merge B в A, exit 1:

```text
Auto-merging docs/conflict-practice.txt
CONFLICT (content): Merge conflict in docs/conflict-practice.txt
Automatic merge failed; fix conflicts and then commit the result.
```

```text
<<<<<<< HEAD
Topic: student ideas
=======
Topic: campus events
>>>>>>> origin/training/conflict-b
```

Решение: Topic: student ideas and campus events. Оба смысла сохранены, маркеры удалены. git add и git commit завершили настоящий merge. Локальный коммит: 998fa0e846b51d4ee7fe9346b39f322b0772d35b.

В GitHub опубликован эквивалентный [merge-коммит c9c4bc82c508b59b437ea736b9b1b360fe27c596](https://github.com/usa1m0n-dev/campus-pulse-team-yurevich-semyon/commit/c9c4bc82c508b59b437ea736b9b1b360fe27c596) с теми же двумя родителями и разрешённой строкой. Различие SHA связано с метаданными при загрузке через API. Воспроизведение выполнено Git, а не написано как вымышленный пример.

Проверка: git show c9c4bc82c508b59b437ea736b9b1b360fe27c596:docs/conflict-practice.txt и git show --no-patch --format=%P c9c4bc82c508b59b437ea736b9b1b360fe27c596.
