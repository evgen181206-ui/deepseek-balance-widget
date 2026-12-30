# DeepSeek Balance — версия для Omarchy (Linux)

Карточка баланса DeepSeek API прямо на обоях Omarchy Linux: баланс в юанях
и пересчёт в рубли по курсу Сбербанка. Порт macOS-виджета
[`v1.2.0`](https://github.com/evgen181206-ui/deepseek-balance-widget/releases/tag/v1.2.0).

Карточка живёт на рабочем столе (layer-shell, под панелью и над обоями),
в строке меню/бара ничего не появляется. Построена как тип виджета
[`anishfn/omarchy-widgets`](https://github.com/anishfn/omarchy-widgets) (MIT):
эта директория содержит плагин целиком, с добавленным типом `deepseek`
(каталог, хелперы в `Model.js`, карточка `widgets/DeepSeek.qml`, секция
загрузки в `Service.qml`, тесты в `tests/deepseek.test.js`).

## Установка

1. Скопируйте содержимое `Omarchy/anishfn.widgets/` в
   `~/.config/omarchy/plugins/anishfn.widgets/`:

   ```bash
   mkdir -p ~/.config/omarchy/plugins/anishfn.widgets
   cp -r Omarchy/anishfn.widgets/. ~/.config/omarchy/plugins/anishfn.widgets/
   ```

   Если плагин `anishfn.widgets` у вас уже стоит — обновите четыре файла:
   `Model.js`, `Service.qml`, `widgets/DeepSeek.qml`, `tests/deepseek.test.js`.

2. Включите плагин **без кнопки в баре**. Не используйте
   `omarchy plugin enable anishfn.widgets` — он добавляет кнопку «Widgets»
   в `bar.layout`. Вручную добавьте плагин в массив `plugins[]` файла
   `~/.config/omarchy/shell.json`:

   ```json
   "plugins": [
     { "id": "anishfn.widgets" }
   ]
   ```

3. Положите API-ключ в файл (тот же путь, что у macOS-приложения):

   ```bash
   mkdir -p ~/.config/deepseek
   printf '%s' 'sk-ваш-ключ' > ~/.config/deepseek/api_key
   chmod 600 ~/.config/deepseek/api_key
   ```

   Альтернатива — переменная окружения `DEEPSEEK_API_KEY`.

4. Перезапустите шелл: `omarchy-restart-shell`.

5. Расположение карточки — `~/.config/omarchy/widgets.json` (плагин создаёт
   его сам при первом запуске; ниже пример карточки 1×1 в левом верхнем
   углу первого монитора):

   ```json
   {
     "version": 2,
     "layout": { "side": "right", "columns": 2, "cellSize": 200,
                 "gap": 16, "marginX": 40, "marginY": 40,
                 "scale": 1, "opacity": 0.72, "radius": 20 },
     "widgets": [
       {
         "id": "deepseek-1",
         "type": "deepseek",
         "enabled": true,
         "monitor": "DP-3",
         "side": "left",
         "col": 0,
         "row": 0,
         "cols": 1,
         "rows": 1,
         "settings": {
           "keyPath": ".config/deepseek/api_key",
           "showRub": true,
           "interval": "300"
         }
       }
     ]
   }
   ```

   `monitor` — имя вывода Hyprland (`hyprctl monitors`) или `""` для всех
   экранов. `interval` — секунды: 60 / 300 / 900 / 1800 / 3600.

## Что показывает карточка

- **Крупное значение** — баланс в юанях (`¥12.34`, от тысячи — без копеек).
  API возвращает несколько балансов аккаунта в негарантированном порядке,
  карточка всегда выбирает запись CNY; если юаня нет — первую попавшуюся.
- **Строка снизу** (акцент цвета темы) — пересчёт в рубли
  (`≈ 156.80 ₽`) по курсу покупки Сбера со страницы
  `mainfin.ru/bank/sberbank/currency`; курс кэшируется на 15 минут,
  при неудаче остаётся последний удачный. Строку можно выключить
  (`showRub: false`).
- **Состояния** вместо значения: «Loading…», «No API key» (нет файла и нет
  переменной окружения), «Check the API key» (ответ 401), «Unavailable»
  (сеть, 429, 5xx, нераспознанный ответ). Нераспознанный ответ никогда
  не показывается как ноль.
- В настройках карточки (панель редактора плагина): путь к файлу ключа,
  рубли вкл/выкл, интервал обновления.

## Безопасность

- Ключ не попадает ни в `widgets.json`, ни в память шелла, ни в аргументы
  процессов: скрипт загрузки читает файл сам и передаёт ключ curl из
  переменной (`ps` видит argv, а не содержимое переменной).
- curl запускается с `--proto =https` и `--max-redirs 0` — запрос баланса
  нельзя перенаправить редиректом с ключом; `--max-time 15`,
  `--max-filesize` ограничивают ответ; весь вызов обёрнут в `timeout`.
- Путь к файлу ключа резолвится как `~/.config/omarchy`-пути elsewhere в
  плагине: `~/` и относительные имена — от домашнего каталога, путь с `..`
  отказывается, а не «чистится».

## Проверка

В директории плагина: `node --test tests/` (267 тестов, включая
согласованность каталога) и `qmllint` на QML-файлы. Статус загрузки виджета
доступен через IPC-функцию `deepseek()` сервиса плагина.

## Благодарности и лицензия

- Тип виджета построен по правилам репозитория
  [`anishfn/omarchy-widgets`](https://github.com/anishfn/omarchy-widgets)
  (MIT, copyright anishfn): каталог, DESIGN.md, шаблоны карточки. Полный текст
  плагина с лицензией — в `anishfn.widgets/`.
- Баланс — DeepSeek API (`api.deepseek.com/user/balance`);
  курс — Сбербанк через `mainfin.ru`.
- Идея и macOS-реализация — этот репозиторий (MIT).