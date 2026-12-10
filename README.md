# Lampa-Next

Это форк исходного проекта [Lampa](https://github.com/yumata/lampa-source) с отдельной Desktop-версией для Windows на Electron.

Проект сохраняет оригинальную кодовую базу Lampa и дополняет её возможностью запуска в виде настольного приложения, а также собственными настройками Lampa Next.

## Desktop-версия

- Запуск Lampa в отдельном окне Windows.
- Использование локальной сборки приложения.
- Поддержка существующих возможностей и плагинов Lampa.
- Автоматическое обновление интерфейса при разработке.

## История изменений

Список изменений: [CHANGELOG.md](CHANGELOG.md).

## Установка

Требуются Node.js и npm.

```bash
git clone https://github.com/TaronJar/Lampa-Next.git
cd Lampa-Next
npm ci
```

## Команды

| Команда | Назначение |
|---|---|
| `npm start` | Запуск веб-режима разработки |
| `npm run dev` | Запуск Desktop в режиме разработки |
| `npm run desktop:build` | Сборка Desktop-версии |
| `npm run desktop` | Запуск собранного Desktop-приложения |
| `npm test` | Запуск тестов |

Для запуска Desktop сначала выполните `npm run desktop:build`.
