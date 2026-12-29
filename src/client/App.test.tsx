// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VocabularySet, VocabularySetSummary } from "../shared/types";
import { App } from "./App";

const savedSetSummary: VocabularySetSummary = {
  id: "64e21ba2-7f6a-4a2d-b841-928e082318ec",
  name: "Home",
  languages: ["English", "Polish"],
  wordCount: 2,
  firstToSecondStats: { wellKnownCount: 0, toLearnCount: 1 },
  secondToFirstStats: { wellKnownCount: 0, toLearnCount: 1 },
  excludedCount: 1,
  wellKnownCount: 0,
  toLearnCount: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const savedSet: VocabularySet = {
  id: savedSetSummary.id,
  name: savedSetSummary.name,
  languages: savedSetSummary.languages,
  words: [
    {
      first: "house",
      second: "dom",
      excluded: false,
      firstToSecondStatus: 0,
      secondToFirstStatus: 0,
    },
    {
      first: "cat",
      second: "kot",
      excluded: true,
      firstToSecondStatus: 5,
      secondToFirstStatus: 5,
    },
  ],
  createdAt: savedSetSummary.createdAt,
};

describe("App", () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("loads a set, opens it, and starts a learning session", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      if (String(input) === "/api/sets") {
        return new Response(JSON.stringify([savedSetSummary]), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (String(input) === `/api/sets/${savedSet.id}`) {
        return new Response(JSON.stringify({
          ...savedSet,
          wordCount: savedSet.words.length,
          sampleWords: savedSet.words.slice(0, 5),
          firstToSecondStats: savedSetSummary.firstToSecondStats,
          secondToFirstStats: savedSetSummary.secondToFirstStats,
          excludedCount: savedSetSummary.excludedCount,
          wellKnownCount: savedSetSummary.wellKnownCount,
          toLearnCount: savedSetSummary.toLearnCount,
        }), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (
        String(input) === `/api/sets/${savedSet.id}/study-series` &&
        init?.method === "POST"
      ) {
        return new Response(
          JSON.stringify({
            words: [{ index: 0, word: savedSet.words[0] }],
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: /Home/ }));
    expect(screen.getByText("Well known")).toBeTruthy();
    await user.click(await screen.findByRole("button", { name: "Start learning" }));

    expect(screen.getByRole("heading", { name: "house" })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(`/api/sets/${savedSet.id}`);
  });
});
