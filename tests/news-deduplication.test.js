import test from "node:test";
import assert from "node:assert/strict";
import { cluster, toks } from "../lib/text.js";

const row = (id, title, topic = "gundem", published = 1_800_000_000, source_id = id) => ({
  id, title, topic, published, source_id, source: "Kaynak " + source_id,
  link: "https://example.com/" + id, summary: "", image: "", posted_at: null,
});

test("aynı gelişmeyi anlatan farklı başlıkları gruplar", () => {
  const result = cluster([
    row(1, "Merkez Bankası faiz kararını bugün açıkladı"),
    row(2, "Merkez Bankası faiz kararını duyurdu", "gundem", 1_800_000_100, 2),
  ]);
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].memberIds, [1, 2]);
});

test("yalnızca benzer birkaç kelime içeren farklı haberleri birleştirmez", () => {
  const result = cluster([
    row(1, "Merkez Bankası faiz kararını bugün açıkladı"),
    row(2, "Merkez Bankası rezerv verilerini kamuoyuyla paylaştı", "gundem", 1_800_000_100, 2),
  ]);
  assert.equal(result.length, 2);
});

test("konu sınıfları farklı haberleri birleştirmez", () => {
  const result = cluster([
    row(1, "Merkez Bankası faiz kararını bugün açıkladı", "ekonomi"),
    row(2, "Merkez Bankası faiz kararını duyurdu", "siyaset", 1_800_000_100, 2),
  ]);
  assert.equal(result.length, 2);
});

test("36 saatten uzak haberleri birleştirmez", () => {
  const result = cluster([
    row(1, "Merkez Bankası faiz kararını bugün açıkladı"),
    row(2, "Merkez Bankası faiz kararını duyurdu", "gundem", 1_800_000_000 + 37 * 3600, 2),
  ]);
  assert.equal(result.length, 2);
});

test("kelime tokenları ilk beş harfe kesilmez", () => {
  assert.notEqual(toks("Ankara").values().next().value, toks("Anket").values().next().value);
});
