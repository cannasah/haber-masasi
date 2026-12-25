import test from "node:test";
import assert from "node:assert/strict";
import { classify, isPaidPromotion, isAmericanFootballNews, shouldExcludeNews } from "./text.js";

test("metin sınıflandırması magazin haberini gündem yerine eğlenceye alır", () => {
  assert.equal(classify("Ünlü oyuncunun yeni dizisi izleyiciyle buluşuyor"), "eglence");
});

test("metin sınıflandırması seyahat haberini yaşam kategorisine alır", () => {
  assert.equal(classify("Yaz tatili için gezilecek yerler ve yeni seyahat rotaları"), "yasam");
});

test("açıkça sponsorlu içerik reklam olarak elenir", () => {
  assert.equal(isPaidPromotion("Sponsorlu içerik: Yeni ürün tanıtımı"), true);
  assert.equal(shouldExcludeNews("Sponsorlu içerik: Yeni ürün tanıtımı"), true);
});

test("Amerikan futbolu haberleri elenir; normal futbol haberleri korunur", () => {
  assert.equal(isAmericanFootballNews("NFL'de Super Bowl heyecanı"), true);
  assert.equal(shouldExcludeNews("NFL'de Super Bowl heyecanı"), true);
  assert.equal(shouldExcludeNews("Süper Lig'de futbol heyecanı"), false);
});

test("reklam sektörünü konu alan normal haberler yanlışlıkla elenmez", () => {
  assert.equal(isPaidPromotion("Reklam sektörü dijital dönüşümü tartışıyor"), false);
});
