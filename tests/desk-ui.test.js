import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeNewsPage, workspaceLimits } from "../lib/desk-ui.js";

test("Haber sayfalaması sıralamayı korur ve her iki sayfadaki tekrarları eler", () => {
  const previous = [{ id: 1, title: "İlk" }, { id: 2, title: "İkinci" }];
  const incoming = [{ id: 2, title: "Tekrar" }, { id: 3 }, { id: 3 }, { id: 4 }];
  assert.deepEqual(mergeNewsPage(previous, incoming), [...previous, { id: 3 }, { id: 4 }]);
  assert.equal(previous.length, 2);
});

test("Dar masaüstünde iki yan panel haber akışının asgari 320px alanını korur", () => {
  const width = 980;
  const gap = 12;
  const { sideMax } = workspaceLimits(width, gap, { hasLive: true, hasSide: true });
  const { liveMax } = workspaceLimits(width, gap, { hasLive: true, hasSide: true, sideWidth: sideMax });
  assert.equal(sideMax, 316);
  assert.equal(liveMax, 320);
  assert.ok(width - sideMax - liveMax - 2 * gap >= 320);
});

test("Tek panel açıkken geniş ekran ve saklanan üst sınırlar korunur", () => {
  const { liveMax, sideMax } = workspaceLimits(1920, 12, { hasLive: true, hasSide: false });
  assert.equal(liveMax, 1588);
  assert.equal(sideMax, 680);
  assert.equal(workspaceLimits(4000, 12, { hasLive: true, hasSide: false }).liveMax, 2400);
});
