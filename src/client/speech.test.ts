import assert from "node:assert/strict";
import test from "node:test";
import { getSpeechLocale } from "./speech.js";

test("resolves vocabulary language names and BCP 47 locale codes", () => {
  assert.equal(getSpeechLocale("English"), "en-US");
  assert.equal(getSpeechLocale("Polish"), "pl-PL");
  assert.equal(getSpeechLocale("Mandarin Chinese"), "zh-CN");
  assert.equal(getSpeechLocale("fr-CA"), "fr-CA");
});

test("returns null for names that cannot safely identify a speech language", () => {
  assert.equal(getSpeechLocale("Made-up language"), null);
});
