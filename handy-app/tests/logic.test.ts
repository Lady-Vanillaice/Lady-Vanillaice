import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBridgeMessage, safeFileName } from "../src/bridge.ts";
import { linkTarget } from "../src/links.ts";

const hosts = ["lady-vanillaice.com"];

test("eigene Seiten bleiben in der App", () => {
  assert.equal(linkTarget("https://lady-vanillaice.com/admin/chat", hosts), "app");
  assert.equal(linkTarget("about:blank", hosts), "app");
});

test("fremde Links gehen nach draußen, auch ähnlich aussehende Adressen", () => {
  for (const url of [
    "https://wa.me/49123",
    "tel:+49123",
    "mailto:a@b.de",
    "http://lady-vanillaice.com/admin",
    "https://lady-vanillaice.com.boese.example/admin",
    "https://lady-vanillaice.com@boese.example/admin",
  ]) {
    assert.equal(linkTarget(url, hosts), "outside", url);
  }
});

test("unbekannte und gefährliche Links werden ignoriert", () => {
  for (const url of ["javascript:alert(1)", "file:///etc/passwd", "kaputt", ""]) {
    assert.equal(linkTarget(url, hosts), "blocked", url);
  }
});

test("Nachrichten aus der Seite werden geprüft", () => {
  assert.equal(parseBridgeMessage("kein json"), null);
  assert.equal(parseBridgeMessage("null"), null);
  assert.equal(parseBridgeMessage('{"type":"open"}'), null);
  assert.deepEqual(parseBridgeMessage('{"type":"open","url":"https://wa.me/1"}'), {
    type: "open",
    url: "https://wa.me/1",
  });
});

test("Dateinamen können keinen Ordner verlassen", () => {
  assert.equal(safeFileName("kassenbuch-2026-12.csv"), "kassenbuch-2026-12.csv");
  assert.ok(!safeFileName("../../x/y.png").includes("/"));
  assert.equal(safeFileName(".."), "Datei");
});
