# DeepSeek Balance — виджет баланса DeepSeek API для строки меню macOS

Нативное приложение для macOS (SwiftUI + MenuBarExtra), которое постоянно показывает
баланс DeepSeek API в строке меню.

## Есть версия для Omarchy (Linux)

Карточка баланса на обоях Omarchy Linux — на основе плагина
[anishfn/omarchy-widgets](https://github.com/anishfn/omarchy-widgets) (MIT):
[Omarchy/README.md](Omarchy/README.md) — установка, настройки, безопасность ключа.

## Скачать

Готовая сборка (macOS 14+, Apple Silicon): **[DeepSeekBalance.app.zip — Releases](https://github.com/evgen181206-ui/deepseek-balance-widget/releases/latest)**

Распакуйте архив или откройте `.dmg`, перетащите `DeepSeekBalance.app` в `/Applications` и запустите
(при первом запуске: правый клик → «Открыть», так как подпись ad-hoc).

## Обновление

Скачайте новый релиз, перетащите `DeepSeekBalance.app` в `/Applications` и нажмите **«Заменить»** —
настройки, автозапуск и API-ключ сохраняются, сносить старую версию не нужно.
При первом запуске после обновления macOS может запросить доступ к ключу в связке ключей —
нажмите **«Разрешать всегда»**: ключ автоматически перенесётся в общий контейнер виджета,
и баланс подтянется в приложении и нативном виджете.

## Возможности

- Баланс всегда виден в menu bar: `✦ ¥12.34` (цвет/иконка меняются при ошибке или нулевом балансе)
- **Нативный виджет macOS (WidgetKit)** для рабочего стола: размеры Small и Medium, добавляется через
  правый клик по рабочему столу → «Изменить виджеты…» → DeepSeek Баланс
- Клик по иконке в menu bar открывает карточку: общий баланс, пополнено, бонусный баланс
- Пересчёт баланса в рубли по курсу Сбербанка (CNY/USD → RUB), курс кэшируется и обновляется вместе с балансом
- Автообновление каждую минуту / 5 / 15 / 30 минут / час (по умолчанию 5 минут)
- Ручное обновление и кэш последнего успешного значения (показывается сразу после запуска)
- API-ключ хранится в связке ключей macOS и в общем контейнере виджета; также поддерживаются:
  - переменная окружения `DEEPSEEK_API_KEY`
  - файл `~/.config/deepseek/api_key`
- Автозапуск при входе в систему (LaunchAgent `app.vibe.DeepSeekBalance`)
- Понятные ошибки: неверный ключ, нет сети, сервер недоступен и т.д.
- Не требует Xcode-проекта: собирается скриптом через `swiftc` из Xcode toolchain

## Установка

```bash
./install.sh
```

Скрипт собирает приложение, кладёт его в `/Applications/DeepSeekBalance.app`,
создаёт LaunchAgent и запускает виджет.

## Первый запуск

1. Нажмите на иконку ✦ в строке меню (справа от часов).
2. Вставьте API-ключ со страницы https://platform.deepseek.com/api_keys
   и нажмите «Сохранить».
3. Готово — баланс появится в строке меню и в карточке.

Если иконки не видно, в строке меню может не хватать места — зажмите ⌘ и перетащите
иконку ✦ в видимую часть строки меню.

## Управление

- Шестерёнка в карточке: замена/удаление ключа, интервал обновления, автозапуск
- «Выход» — закрыть виджет (при следующем входе в систему запустится снова,
  если включён автозапуск)

## Удаление

```bash
pkill -f /Applications/DeepSeekBalance.app
rm -rf /Applications/DeepSeekBalance.app
rm -f ~/Library/LaunchAgents/app.vibe.DeepSeekBalance.plist
# ключ из Keychain:
security delete-generic-password -s app.vibe.DeepSeekBalance -a deepseek-api-key
defaults delete app.vibe.DeepSeekBalance
```

## Структура

```
DeepSeekBalance/
├── Sources/
│   ├── DeepSeekBalanceApp.swift  # @main, MenuBarExtra
│   ├── BalanceStore.swift        # API, Keychain, кэш, таймер, LaunchAgent
│   ├── SberbankRate.swift        # курс Сбербанка (mainfin.ru)
│   ├── SharedState.swift         # общий state.json для нативного виджета
│   └── Views.swift               # UI карточки, настроек и label в menu bar
├── Widget/Sources/               # нативное WidgetKit-расширение (Small/Medium)
├── Widget/Resources/             # Info.plist и entitlements расширения
├── Resources/Info.plist
├── Scripts/make_icon.swift       # генерация иконки приложения
├── build.sh                      # сборка .app + .appex через swiftc + iconutil
└── install.sh                    # установка в /Applications + LaunchAgent + pluginkit
```
