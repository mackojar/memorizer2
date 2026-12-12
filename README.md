# Memorize

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```sh
npm install
npm run dev:server
```

In a second terminal, run:

```sh
npm run dev
```

Open the Vite URL shown in the second terminal. The development server proxies API requests to the Node server.

## Import a vocabulary set

Upload a UTF-8 CSV without a header row. Each row must have exactly two non-empty columns; quoted CSV fields are supported. Enter the set name and the language for each column. New words start with the `unknown` progress status.

Sets are stored as individual JSON files in `data/sets` by default. Set `DATA_DIR` to use another directory.

## Learning

Select a saved set, choose which language to see first, and start a session. Each session randomly selects up to ten words that are not already `well-known`. Rate whether you know the prompt before its translation is shown, then rate it again after the reveal; confirming the second rating advances to the next word. Previous and next navigation can also be used to move freely through the session. A word becomes `well-known` only when both answers are positive; otherwise it becomes `needs-practice`. Incomplete answers leave the word's previous progress unchanged. Progress is saved when you finish the session. Set cards show counts of words known well and words to learn.

The app follows the operating system's light/dark appearance by default. Use the theme switch to override it.

## Build and run

```sh
npm run build
npm start
```

The production server serves the built app and API on port 3001 by default. Set `PORT` to change the port.
