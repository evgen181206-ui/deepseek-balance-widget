const test = require("node:test")
const assert = require("node:assert/strict")
const Model = require("../Model.js")

// ---------------------------------------------------------------- key paths

test("an empty key path means the default file under home", () => {
  assert.equal(Model.deepseekKeyPath("", "/home/someone"),
    "/home/someone/.config/deepseek/api_key")
  assert.equal(Model.deepseekKeyPath("   ", "/home/someone"),
    "/home/someone/.config/deepseek/api_key")
  assert.equal(Model.deepseekKeyPath(undefined, "/home/someone"),
    "/home/someone/.config/deepseek/api_key")
})

test("a tilde path and a bare name resolve against home", () => {
  assert.equal(Model.deepseekKeyPath("~/.config/deepseek/api_key", "/home/someone"),
    "/home/someone/.config/deepseek/api_key")
  assert.equal(Model.deepseekKeyPath("keys/deepseek", "/home/someone"),
    "/home/someone/keys/deepseek")
})

test("an absolute path stays itself", () => {
  assert.equal(Model.deepseekKeyPath("/srv/keys/deepseek", "/home/someone"),
    "/srv/keys/deepseek")
})

test("a path that climbs out with .. is refused, not cleaned up", () => {
  assert.equal(Model.deepseekKeyPath("~/../etc/passwd", "/home/someone"), "")
  assert.equal(Model.deepseekKeyPath("/home/someone/../other/key", "/home/someone"), "")
})

test("newlines and control characters never reach a path", () => {
  assert.equal(Model.deepseekKeyPath("keys/a\nb", "/home/someone"), "/home/someone/keys/ab")
  assert.equal(Model.deepseekKeyPath("/keys/a\r\nb", "/home/someone"), "/keys/ab")
})

test("only enabled deepseek cards contribute their key files, once each", () => {
  const config = {
    widgets: [
      { type: "deepseek", enabled: true, settings: { keyPath: "~/a" } },
      { type: "deepseek", enabled: true, settings: { keyPath: "~/a" } },
      { type: "deepseek", enabled: false, settings: { keyPath: "~/b" } },
      { type: "deepseek", enabled: true, settings: { keyPath: "" } },
      { type: "crypto", enabled: true, settings: { keyPath: "~/c" } }
    ]
  }
  const paths = Model.deepseekKeyPathsInUse(config, "/home/someone")
  assert.deepEqual(paths, [
    "/home/someone/a",
    "/home/someone/.config/deepseek/api_key"
  ])
})

// ---------------------------------------------------------------- settings

test("the interval is a number from the list, and anything else is the default", () => {
  assert.equal(Model.deepseekIntervalOf({ interval: "60" }), 60)
  assert.equal(Model.deepseekIntervalOf({ interval: "3600" }), 3600)
  assert.equal(Model.deepseekIntervalOf({ interval: "999" }), Model.DEEPSEEK_DEFAULT_INTERVAL)
  assert.equal(Model.deepseekIntervalOf({}), Model.DEEPSEEK_DEFAULT_INTERVAL)
  assert.equal(Model.deepseekIntervalOf(null), Model.DEEPSEEK_DEFAULT_INTERVAL)
})

test("rubles are shown unless the card turns them off", () => {
  assert.equal(Model.deepseekShowRub({}), true)
  assert.equal(Model.deepseekShowRub(null), true)
  assert.equal(Model.deepseekShowRub({ showRub: true }), true)
  assert.equal(Model.deepseekShowRub({ showRub: false }), false)
})

test("the rate page is wanted only while an enabled card asks for it", () => {
  const on = { widgets: [{ type: "deepseek", enabled: true, settings: { showRub: true } }] }
  const off = { widgets: [{ type: "deepseek", enabled: true, settings: { showRub: false } }] }
  const disabled = { widgets: [{ type: "deepseek", enabled: false, settings: { showRub: true } }] }
  const none = { widgets: [] }
  assert.equal(Model.deepseekRublesWanted(on), true)
  assert.equal(Model.deepseekRublesWanted(off), false)
  assert.equal(Model.deepseekRublesWanted(disabled), false)
  assert.equal(Model.deepseekRublesWanted(none), false)
})

// ---------------------------------------------------------------- the fetch

test("the fetch command keeps the key path as an argument, not in the script", () => {
  const command = Model.deepseekCommand("/home/someone/.config/deepseek/api_key")
  assert.ok(Array.isArray(command))
  assert.equal(command[0], "/usr/bin/timeout")
  assert.equal(command[command.length - 1], "/home/someone/.config/deepseek/api_key")
  const script = command[command.indexOf("-c") + 1]
  assert.equal(script.indexOf("/home/someone"), -1, "the path must not be interpolated")
  assert.ok(script.indexOf("DEEPSEEK_API_KEY") !== -1, "the env fallback must be there")
  assert.ok(script.indexOf("https://api.deepseek.com/user/balance") !== -1)
  assert.ok(script.indexOf("--max-redirs") !== -1, "a redirect must not carry the key")
  // curl must be one line: `sh` reads each line as its own command, and a
  // continuation that survives review dies in the shell.
  const curlLines = script.split("\n").filter((line) => line.indexOf("/usr/bin/curl") === 0)
  assert.equal(curlLines.length, 1, "curl must be exactly one line")
  assert.ok(curlLines[0].indexOf("-w") !== -1 && curlLines[0].indexOf("-H") !== -1)
})

test("the fetch command refuses a path that is not absolute", () => {
  assert.equal(Model.deepseekCommand(""), null)
  assert.equal(Model.deepseekCommand("relative/key"), null)
  assert.equal(Model.deepseekCommand(null), null)
})

// ---------------------------------------------------------------- parsing

const BALANCE_BODY = JSON.stringify({
  is_available: true,
  balance_infos: [
    {
      currency: "CNY",
      total_balance: "12.34",
      granted_balance: "0.00",
      topped_up_balance: "12.34"
    }
  ]
})

test("a 200 with a balance parses into ok", () => {
  const result = Model.parseDeepSeekOutput(BALANCE_BODY + "\n200")
  assert.equal(result.state, "ok")
  assert.equal(result.balance.isAvailable, true)
  assert.equal(result.balance.infos.length, 1)
  assert.equal(result.balance.infos[0].currency, "CNY")
  assert.equal(result.balance.infos[0].total, 12.34)
})

test("a 401 is the one refusal the card can act on", () => {
  const result = Model.parseDeepSeekOutput('{"error":{"message":"Authentication Failed"}}\n401')
  assert.equal(result.state, "auth")
})

test("the no-key marker is recognised wherever it lands", () => {
  assert.equal(Model.parseDeepSeekOutput("DEEPSEEK_NO_KEY\n").state, "nokey")
})

test("anything else is unavailable, never a zero", () => {
  assert.equal(Model.parseDeepSeekOutput("").state, "unavailable")
  assert.equal(Model.parseDeepSeekOutput("   ").state, "unavailable")
  assert.equal(Model.parseDeepSeekOutput("curl: (6) Could not resolve host\n").state, "unavailable")
  assert.equal(Model.parseDeepSeekOutput("<html>502</html>\n502").state, "unavailable")
  assert.equal(Model.parseDeepSeekOutput("not json\n200").state, "unavailable")
  assert.equal(Model.parseDeepSeekOutput('{"is_available": true}\n200').state, "unavailable")
})

test("a balance row that does not parse is dropped, not guessed at", () => {
  const body = JSON.stringify({
    is_available: true,
    balance_infos: [
      { currency: "CNY", total_balance: "5.00" },
      { currency: "XX", total_balance: "1.00" },
      { currency: "USD", total_balance: "abc" },
      { currency: "EUR", total_balance: "-1" }
    ]
  })
  const balance = Model.parseDeepSeekBalance(body)
  assert.equal(balance.infos.length, 1)
  assert.equal(balance.infos[0].currency, "CNY")
})

test("is_available must be a real boolean", () => {
  assert.equal(Model.parseDeepSeekBalance('{"is_available": "yes", "balance_infos": []}'), null)
  assert.equal(Model.parseDeepSeekBalance('{"is_available": false, "balance_infos": []}').isAvailable, false)
})

// ---------------------------------------------------------------- rates

test("the rates page answers with buy and sell for the currencies it prints", () => {
  const html = '<div id="buy_cny" data-curse-val="12.68"></div>'
    + '<div id="sell_cny" data-curse-val="13.10"></div>'
    + '<div id="buy_usd" data-curse-val="89.50"></div>'
    + '<div id="sell_usd" data-curse-val="91.20"></div>'
  const rates = Model.parseSberbankRates(html)
  assert.equal(rates.CNY.buy, 12.68)
  assert.equal(rates.CNY.sell, 13.1)
  assert.equal(rates.USD.buy, 89.5)
})

test("a half rate is not a rate", () => {
  const html = '<div id="buy_cny" data-curse-val="12.68"></div>'
  assert.equal(Model.parseSberbankRates(html), null)
})

test("a comma decimal still parses, and an absurd number does not", () => {
  const html = '<div id="buy_cny" data-curse-val="12,68"></div>'
    + '<div id="sell_cny" data-curse-val="13,10"></div>'
  const rates = Model.parseSberbankRates(html)
  assert.equal(rates.CNY.buy, 12.68)

  const huge = '<div id="buy_cny" data-curse-val="9999999"></div>'
    + '<div id="sell_cny" data-curse-val="13.10"></div>'
  assert.equal(Model.parseSberbankRates(huge), null)
})

test("an empty page is nothing, not a zero rate", () => {
  assert.equal(Model.parseSberbankRates(""), null)
  assert.equal(Model.parseSberbankRates("<html></html>"), null)
})

test("the rates command asks a browser for the page, over https only", () => {
  const command = Model.deepseekRatesCommand()
  assert.ok(Array.isArray(command))
  assert.ok(command.indexOf("-A") !== -1)
  assert.ok(command.indexOf("--proto") !== -1)
  assert.ok(command.indexOf("https://mainfin.ru/bank/sberbank/currency") !== -1)
})

// ---------------------------------------------------------------- labels

test("money is a magnitude with cents only under a thousand", () => {
  assert.equal(Model.deepseekMoneyLabel(12.34, "CNY"), "¥12.34")
  assert.equal(Model.deepseekMoneyLabel(1234, "CNY"), "¥1,234")
  assert.equal(Model.deepseekMoneyLabel(0, "RUB"), "₽0.00")
  assert.equal(Model.deepseekMoneyLabel(89.5, "USD"), "$89.50")
})

test("a currency this has never heard of still gets its code", () => {
  assert.equal(Model.deepseekCurrencySymbol("EUR"), "EUR ")
  assert.equal(Model.deepseekMoneyLabel(5, "EUR"), "EUR 5.00")
})

test("money that is not a number is nothing, never zero", () => {
  assert.equal(Model.deepseekMoneyLabel(null, "CNY"), "")
  assert.equal(Model.deepseekMoneyLabel(undefined, "CNY"), "")
  assert.equal(Model.deepseekMoneyLabel("abc", "CNY"), "")
  assert.equal(Model.deepseekMoneyLabel(-1, "CNY"), "")
})

test("rubles are the buy-side conversion, and only when the rate arrived", () => {
  const rates = { CNY: { buy: 12.68, sell: 13.1 } }
  assert.equal(Model.deepseekRubles(10, rates), 126.8)
  assert.equal(Model.deepseekRubles(10, rates, "CNY"), 126.8)
  assert.equal(Model.deepseekRubles(10, {}), null)
  assert.equal(Model.deepseekRubles(10, { CNY: { buy: 0, sell: 1 } }), null)
  assert.equal(Model.deepseekRubles(null, rates), null)
})

test("another currency converts at its own rate", () => {
  const rates = { CNY: { buy: 12.68, sell: 13.1 }, USD: { buy: 81.7, sell: 83.9 } }
  assert.equal(Model.deepseekRubles(10, rates, "USD"), 817)
  assert.equal(Model.deepseekRubles(10, rates, "EUR"), null)
  assert.equal(Model.deepseekRubles(10, rates, "usd"), 817)
})