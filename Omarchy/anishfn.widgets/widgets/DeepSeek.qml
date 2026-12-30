import QtQuick
import qs.Commons
import "../Model.js" as Model

// The balance of a DeepSeek API account.
//
// Left-ragged rather than centred, for the reason the crypto card gives: a
// label, a balance and a ruble line are three things of different lengths,
// and ragging them off a common left edge is what stops it looking like a
// scoreboard.
//
// The ruble line is the card's one accent, which is the DESIGN.md rule put
// to work: it is the single derived detail that earns attention -- the
// balance is the number you came for, and what that number is worth in the
// currency you actually spend is the one fact beside it worth a glance.
Item {
  id: root

  // Injected by Surface.qml.
  property var service: null
  property var instance: null
  property var card: null
  readonly property var settings: instance && instance.settings ? instance.settings : ({})

  readonly property color foreground: Color.foreground
  readonly property color accent: Color.accent
  readonly property color dim: Util.alpha(Color.foreground, 0.55)
  readonly property string fontFamily: Style.font.family

  // Both sizes this card offers are one row tall, so the short axis is the
  // cell and the drawing is identical at 160px and at 260px. See DESIGN.md
  // on why a card taller than one row would have to divide by its span.
  readonly property real unit: Math.min(width, height)
  readonly property real pad: Math.round(unit * 0.115)

  readonly property real labelSize: Math.max(8, Math.round(unit * 0.075))
  readonly property real valueSize: Math.max(12, Math.round(unit * 0.23))
  readonly property real detailSize: Math.max(8, Math.round(unit * 0.068))

  // ------------------------------------------------------------- settings

  readonly property bool showRub: Model.deepseekShowRub(settings)

  // Resolved the same way the service resolves it, so the card reads the
  // stored balance under the same key the fetch wrote it under.
  readonly property string keyPath: {
    if (!service) return ""
    return Model.deepseekKeyPath(settings.keyPath, service.home)
  }

  // ------------------------------------------------------------- the data

  // key path -> { state, balance, fetchedAt }, written by Service.qml.
  readonly property var balances: service && service.deepseekBalances ? service.deepseekBalances : ({})
  readonly property string error: service ? String(service.deepseekError || "") : ""
  readonly property var rates: service && service.deepseekRates ? service.deepseekRates : ({})

  // The stored result for this card's key file, when it is a good one. A
  // balance that has not arrived is not a balance of zero -- the card says
  // it does not know, which is never the same as knowing.
  readonly property var entry: keyPath ? balances[keyPath] : null
  readonly property var balance: entry && entry.state === "ok" && entry.balance ? entry.balance : null

  // The yuan entry, because that is the balance this card was built for. The
  // API returns its rows in an order nobody promised: an account holding both
  // a yuan and a dollar balance can answer with either first, and picking
  // "whatever came first" made the card show $0.00 on one refresh and ¥5.87
  // on the next. CNY first, and the first row as the fallback for an account
  // that holds something else entirely.
  readonly property var info: {
    if (!balance || balance.infos.length === 0) return null
    for (var i = 0; i < balance.infos.length; i++)
      if (balance.infos[i].currency === "CNY") return balance.infos[i]
    return balance.infos[0]
  }

  readonly property bool ready: info !== null

  // ------------------------------------------------------------- the words

  readonly property string valueText: info
    ? Model.deepseekMoneyLabel(info.total, info.currency)
    : ""

  // What the balance is worth in rubles, or nothing while the rate has not
  // arrived: a conversion is a fact, and a fact that has not arrived is not
  // a zero to be drawn. The rate is the one belonging to the entry's own
  // currency -- a dollar balance converted at the yuan rate would be a
  // number nobody asked for.
  readonly property real rublesValue: info ? Model.deepseekRubles(info.total, rates, info.currency) : null
  readonly property string rubleText: (showRub && rublesValue !== null)
    ? "≈ " + Model.deepseekMoneyLabel(rublesValue, "RUB")
    : ""

  // Which nothing the card is saying, in the place the value would be.
  readonly property string waitingText: {
    if (keyPath === "") return "No key file"
    if (error === "nokey") return "No API key"
    if (error === "auth") return "Check the API key"
    if (error !== "") return "Unavailable"
    return "Loading…"
  }

  // ---------------------------------------------------------------- paint

  Item {
    anchors.fill: parent
    anchors.margins: root.pad

    // The head: which account this is. It stays while the card is still
    // waiting -- a card that has not loaded should still be able to say which
    // of the widgets on your wallpaper it is, which is what a bare "Loading…"
    // cannot do.
    Text {
      id: labelLine

      anchors.left: parent.left
      anchors.right: parent.right
      anchors.top: parent.top
      textFormat: Text.PlainText
      text: "DeepSeek"
      color: root.dim
      font.family: root.fontFamily
      font.pixelSize: root.labelSize
      font.letterSpacing: Math.round(root.labelSize * 0.1)
      elide: Text.ElideRight
      renderType: Text.NativeRendering
    }

    // The number you came for, hard against the left edge. Light at size, the
    // way every large value in this set is: it reads calmer, and it is what
    // makes these look like faces rather than readouts.
    Text {
      id: valueLine

      anchors.left: parent.left
      anchors.right: parent.right
      anchors.top: labelLine.bottom
      anchors.topMargin: Math.round(root.unit * 0.045)
      textFormat: Text.PlainText
      text: root.ready ? root.valueText : root.waitingText
      color: root.ready ? root.foreground : root.dim
      font.family: root.fontFamily
      // The waiting words are a sentence, not a value, and set at the value's
      // size they would be the loudest thing on a card that has nothing to
      // say yet.
      font.pixelSize: root.ready ? root.valueSize : root.detailSize
      font.weight: root.ready ? Font.Light : Font.Normal
      // A long balance shrinks to fit rather than eliding: the digits before
      // the point are the ones that matter, and "0.4213" cut to "0.42…" is a
      // worse answer than the same number set smaller.
      fontSizeMode: root.ready ? Text.HorizontalFit : Text.FixedSize
      minimumPixelSize: Math.max(11, Math.round(root.unit * 0.11))
      elide: Text.ElideRight
      renderType: Text.NativeRendering
    }

    // What the balance is worth in rubles, along the bottom. Dropped rather
    // than crowded when the card is short enough that it would climb back
    // into the balance above it -- the weather card's rule, for the same
    // reason.
    Text {
      id: rubleLine

      anchors.left: parent.left
      anchors.right: parent.right
      anchors.bottom: parent.bottom
      visible: root.ready && root.rubleText !== ""
        && y > valueLine.y + valueLine.height
      textFormat: Text.PlainText
      text: root.rubleText
      // The one accent on the card.
      color: root.accent
      font.family: root.fontFamily
      font.pixelSize: root.detailSize
      elide: Text.ElideRight
      renderType: Text.NativeRendering
    }
  }
}