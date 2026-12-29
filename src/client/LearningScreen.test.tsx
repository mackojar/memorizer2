// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VocabularySet } from "../shared/types";
import type { StudyQueueItem } from "../shared/study";
import { LearningScreen, type ProgressUpdate } from "./LearningScreen";

const initialSet: VocabularySet = {
  id: "64e21ba2-7f6a-4a2d-b841-928e082318ec",
  name: "Home",
  languages: ["English", "Polish"],
  words: [{
    first: "house",
    second: "dom",
    excluded: false,
    firstToSecondStatus: 0,
    secondToFirstStatus: 0,
  }],
  createdAt: "2026-01-01T00:00:00.000Z",
};

const queue: StudyQueueItem<VocabularySet["words"][number]>[] = [{
  index: 0,
  word: initialSet.words[0],
}];

describe("LearningScreen", () => {
  afterEach(cleanup);

  it("edits either word and displays the saved values on the card", async () => {
    let updatedSet = initialSet;
    const onWordRated = vi.fn(async (_update: ProgressUpdate) => {});
    const onWordEdited = vi.fn(
      async (wordIndex: number, field: "first" | "second", value: string) => {
        updatedSet = {
          ...updatedSet,
          words: updatedSet.words.map((word, index) =>
            index === wordIndex ? { ...word, [field]: value } : word,
          ),
        };
        return updatedSet.words[wordIndex];
      },
    );

    render(
      <LearningScreen
        set={initialSet}
        direction={0}
        queue={queue}
        onWordRated={onWordRated}
        onWordEdited={onWordEdited}
        onNewSeries={async () => []}
        onFinish={vi.fn()}
        isDarkTheme={false}
        onToggleTheme={vi.fn()}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    fireEvent.change(screen.getByRole("textbox", { name: "Edit English word" }), {
      target: { value: "home" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onWordEdited).toHaveBeenLastCalledWith(0, "first", "home");
    expect(screen.getByRole("heading", { name: "home" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "I know it" }));
    expect(screen.getByText("dom")).toBeTruthy();

    const editButtons = screen.getAllByRole("button", { name: "Edit" });
    await user.click(editButtons[1]);
    fireEvent.change(screen.getByRole("textbox", { name: "Edit Polish translation" }), {
      target: { value: "mieszkanie" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onWordEdited).toHaveBeenLastCalledWith(0, "second", "mieszkanie");
    expect(screen.getByText("mieszkanie")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "I know it" }));
    expect(onWordRated).toHaveBeenCalledWith({
      wordIndex: 0,
      direction: 0,
      known: true,
    });
  });
});
