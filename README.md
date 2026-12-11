# Lampa Next

Десктопный форк проекта [Lampa](https://github.com/yumata/lampa-source) с дополнительными возможностями.

## Возможности

- Windows-приложение на Electron.
- Воспроизведение через встроенный или внешний видеоплеер.
- Встроенный менеджер TorrServer GST.
- Собственное меню настроек с разделами «Контент», «Безопасность», «Интерфейс» и «TorrServer GST».
- Компактный предпросмотр карточек с постером, жанрами и описанием;
- Отдельное хранение пользовательских данных.
- Автоматическая проверка обновлений и установка (на усмотрение пользователя)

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

Пользовательские настройки и данные хранятся по этому пути:

```text
%APPDATA%\\Lampa Next
```
Порт TorrServer GST по умолчанию :8091

## Изменения

История обновлений: [CHANGELOG.md](CHANGELOG.md).

## Исходный проект

[Lampa](https://github.com/yumata/lampa-source)
