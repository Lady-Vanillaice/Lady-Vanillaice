/**
 * Läuft in der Webseite, bevor sie lädt. Zwei Dinge kann eine Webseite in einer
 * App nicht allein: Dateien speichern und neue Fenster öffnen (z. B. WhatsApp).
 * Beides wird hier abgefangen und an die App geschickt.
 */
export const bridgeScript = `(function () {
  if (window.__lviApp) return;
  window.__lviApp = true;

  function send(message) {
    window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }

  // Die Seite gibt ihre Datei-Adresse teils sofort wieder frei, darum die Datei selbst merken.
  var blobs = new Map();
  var createObjectURL = URL.createObjectURL.bind(URL);
  var revokeObjectURL = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = function (object) {
    var url = createObjectURL(object);
    if (object instanceof Blob) blobs.set(url, object);
    return url;
  };
  URL.revokeObjectURL = function (url) {
    blobs.delete(url);
    revokeObjectURL(url);
  };

  function sendFile(name, blob) {
    var reader = new FileReader();
    reader.onload = function () {
      send({ type: "file", name: name, mime: blob.type, base64: String(reader.result).split(",")[1] || "" });
    };
    reader.onerror = function () { send({ type: "file-error" }); };
    reader.readAsDataURL(blob);
  }

  function saveLink(link) {
    if (!link.hasAttribute("download")) return false;
    var name = link.getAttribute("download") || "Datei";
    if (blobs.has(link.href)) {
      sendFile(name, blobs.get(link.href));
      return true;
    }
    if (link.href.indexOf("data:") === 0) {
      fetch(link.href)
        .then(function (response) { return response.blob(); })
        .then(function (blob) { sendFile(name, blob); })
        .catch(function () { send({ type: "file-error" }); });
      return true;
    }
    return false;
  }

  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!saveLink(this)) click.call(this);
  };
  document.addEventListener("click", function (event) {
    var link = event.target instanceof Element && event.target.closest("a[download]");
    if (link && saveLink(link)) event.preventDefault();
  }, true);

  // Die Seite öffnet manchmal erst ein leeres Fenster und setzt die Adresse später.
  window.open = function (url) {
    var closed = false;
    function go(next) {
      if (closed || !next || String(next) === "about:blank") return;
      send({ type: "open", url: new URL(String(next), window.location.href).href });
    }
    go(url);
    var place = {
      assign: go,
      replace: go,
      get href() { return "about:blank"; },
      set href(next) { go(next); }
    };
    return {
      get closed() { return closed; },
      close: function () { closed = true; },
      focus: function () {},
      opener: null,
      get location() { return place; },
      set location(next) { go(next); }
    };
  };
})();
true;`;

export type BridgeMessage =
  | { type: "file"; name: string; mime: string; base64: string }
  | { type: "file-error" }
  | { type: "open"; url: string };

export function parseBridgeMessage(raw: string): BridgeMessage | null {
  try {
    const data = JSON.parse(raw);
    if (data?.type === "file-error") return { type: "file-error" };
    if (data?.type === "open" && typeof data.url === "string") return { type: "open", url: data.url };
    if (
      data?.type === "file" &&
      typeof data.name === "string" &&
      typeof data.mime === "string" &&
      typeof data.base64 === "string"
    ) {
      return { type: "file", name: data.name, mime: data.mime, base64: data.base64 };
    }
  } catch {
    // keine Nachricht von uns
  }
  return null;
}

export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^\p{L}\p{N}._ -]/gu, "-").replace(/^\.+/, "").slice(0, 120);
  return cleaned || "Datei";
}
