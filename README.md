# Тетрадь

Одностраничное приложение для личных заметок. Запись можно добавить, найти по заголовку или тексту, отобрать по категории и удалить. Данные остаются в IndexedDB браузера на том же устройстве. Серверной синхронизации нет.

## Происхождение

Основа — [IndexedDB notes demo от MDN](https://github.com/mdn/learning-area/tree/main/javascript/apis/client-side-storage/indexeddb/notes) из репозитория mdn/learning-area, [демонстрация](https://mdn.github.io/learning-area/javascript/apis/client-side-storage/indexeddb/notes/). Снимок main при подготовке — 21973263ba859ff3477919087b488157f9d618a6. Лицензия исходного примера — CC0 1.0, см. LICENSE.

В original/ сохранены исходные index.html, style.css и index.js. В site/ адаптирован интерфейс и код работы с IndexedDB. Добавлены категории, поиск, проверка ввода, подтверждение удаления, автотесты и публикация.

## Структура

- site/index.html — страница, форма, поиск и список.
- site/style.css — оформление для компьютеров и телефонов.
- site/index.js — работа с данными, создание и удаление записей, отображение и фильтрация.
- tests/test_notes.py — семь браузерных тестов Playwright и временный HTTP-сервер.
- .github/workflows/pages.yml — сценарий GitHub Actions.

## База данных

База tetrad_notes_ci, версия 1. В хранилище categories находятся три категории. Поле categoryId связывает заметку с категорией. Наличие категории проверяет JavaScript.

```mermaid
erDiagram
  categories ||--o{ notes_os : "содержит"
  categories {
    int id PK
    string name
  }
  notes_os {
    int id PK
    string title
    string body
    int categoryId
    int createdAt
  }
```

## CI/CD

В Settings → Pages → Source нужно выбрать GitHub Actions. При push в main или master запускаются проверки. Публикация возможна только из основной ветки и после успешных тестов. В GitHub Pages передаётся только содержимое site/.

1. Открытие страницы, проверка заголовка и кнопки.
2. Создание записи.
3. Сохранение после перезагрузки.
4. Запрет пустого ввода и пробелов.
5. Поиск по заголовку и тексту.
6. Фильтрация и сброс фильтра.
7. Отмена и подтверждение удаления.

## Необязательный локальный запуск

Из корня проекта с Python 3.12 запустить `python -m http.server 8000 --bind 127.0.0.1 --directory site` и открыть http://127.0.0.1:8000/. Для завершения нажать Ctrl+C.

Для тестов в виртуальном окружении Python выполнить следующие команды. Тесты запускают свой HTTP-сервер.

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium
python tests/test_notes.py
```
