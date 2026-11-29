# Примеры импорта

Все данные в этой папке вымышленные: названия начинаются с «ПРИМЕР»,
ссылки ведут на example.com.

- `offers-template.csv` — шаблон таблицы для магазина или поставщика.
  Разделитель `;`, кодировка UTF-8. Обязательны «Название» и «Цена».
- `feed-sample.yml` — товарный фид YML (формат Яндекс.Маркета).
- `api-response.json` — ответ партнёрского API в контракте сервиса.

Проверка импорта:

```
python -m forma_catalog import examples\offers-template.csv --name "Проверка CSV"
python -m forma_catalog import examples\feed-sample.yml --name "Проверка YML"
python -m forma_catalog import examples\api-response.json --name "Проверка JSON"
```
