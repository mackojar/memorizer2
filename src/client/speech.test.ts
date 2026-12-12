import assert from "node:assert/strict";
import test from "node:test";
import { getSpeechLocale, normalizeSpokenAnswer } from "./speech.js";

test("resolves vocabulary language names and BCP 47 locale codes", () => {
  assert.equal(getSpeechLocale("English"), "en-US");
  assert.equal(getSpeechLocale("Polish"), "pl-PL");
  assert.equal(getSpeechLocale("Mandarin Chinese"), "zh-CN");
  assert.equal(getSpeechLocale("fr-CA"), "fr-CA");
});

test("returns null for names that cannot safely identify a speech language", () => {
  assert.equal(getSpeechLocale("Made-up language"), null);
});

test("normalizes speech transcripts for case, spacing, and punctuation", () => {
  assert.equal(normalizeSpokenAnswer("  Hello,  WORLD! "), "hello world");
  assert.equal(normalizeSpokenAnswer("café"), normalizeSpokenAnswer("cafe\u0301"));
  assert.notEqual(normalizeSpokenAnswer("café"), normalizeSpokenAnswer("cafe"));
});
