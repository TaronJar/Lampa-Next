# Lampa Next

Lampa Next — форк [Lampa](https://github.com/yumata/lampa-source) с настольным приложением для Windows.

## Возможности

- Отдельное Windows-приложение на Electron.
- Воспроизведение через встроенный или внешний видеоплеер.
- Встроенный менеджер TorrServer GST.
- Собственное меню настроек с разделами «Контент», «Безопасность», «Интерфейс» и «TorrServer GST».
- Компактное предпросмотр карточек с постером, жанрами и описанием; функцию можно отключить в настройках интерфейса (по умолчанию включена).
- Отдельное хранение пользовательских данных.

## Запуск и разработка

Требуются Windows x64, Node.js и Git.

```bash
git clone https://github.com/TaronJar/Lampa-Next.git
cd Lampa-Next
npm install
npm run dev
```

Команда `npm run dev` запускает Desktop-версию в режиме разработки.

## Сборка

Создать Windows-установщик:

```bash
npm run desktop:installer
```

## Данные приложения

Пользовательские настройки и данные хранятся отдельно от браузерной Lampa:

```text
%APPDATA%\\Lampa Next
```

## Изменения

История обновлений: [CHANGELOG.md](CHANGELOG.md).

## Исходный проект

[Lampa](https://github.com/yumata/lampa-source)
