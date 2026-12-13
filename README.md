# Memorize

## Requirements

- Node.js 20.19+ (20.x only) or 22.12+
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

Upload a UTF-8 CSV without a header row. Each row must have exactly two non-empty columns; quoted CSV fields are supported. Enter the set name and the language for each column. New words start at progress score `0` (not known).

Sets are stored as individual JSON files in `data/sets` by default. Set `DATA_DIR` to use another directory.

## Learning

Select a saved set, choose which language to see first, and start a session. Each session randomly selects up to ten words with a weighted draw based on that direction's score: lower scores are more likely to appear, and words at score 5 are excluded. Words marked `excluded` are never selected in either direction. Words below score 5 repeat in the same order for another round; words that reach score 5 are removed from later rounds. Rate whether you know the prompt before its translation is shown, then rate it again after the reveal. If a word at score 0 is known, it is marked `excluded` permanently. Each completed rating is saved immediately. The revealed translation can be edited with **Edit**.

Every word has two independent scores from 0 to 5: one for learning from the first language to the second, and one for the reverse direction. A score of 0 means not yet learned, 1–4 track increasing familiarity, and 5 means well known. Knowing a word from score 0 raises it to 5 and permanently excludes it from learning; not knowing it raises it to 1. For other scores, a correct answer increases the score and an incorrect one decreases it, with a minimum of 1. Set cards show known-well and still-to-learn counts separately for each direction. Existing sets with a single score are read as 0 in each direction without changing the stored files. You can reset scores in a set; excluded words stay excluded.

Enable **Voice answers** during a session to answer by speaking the translation instead of choosing a rating. Select **Speak answer** for each word to start listening; the app uses the set's language for recognition and shows whether the recognized answer matches. This requires microphone permission and a browser that supports speech recognition.

The language fields suggest ten widely spoken languages plus Polish and also allow custom language names. The app follows the operating system's light/dark appearance by default. Use the theme switch to override it.

## Build and run

```sh
npm run build
npm start
```

The production server serves the built app and API on port 3001 by default. Set `PORT` to change the port.

## Tests

Run all backend and UI tests with `npm test`. The suites can also be run separately with `npm run test:node` or `npm run test:ui`. The UI suite uses Vitest 5 and requires Node 22.12, 24, or 26+.

## Install on Raspberry Pi OS

Clone this project onto the Pi and install Node.js 20.19+ (20.x only) or 22.12+. Run the installer as your normal user (not with `sudo`), passing the release version to install:

```sh
bash scripts/install-systemd.sh 1.0.1
```

The installer downloads the matching release archive from GitHub, installs production dependencies, and creates or restarts the `memorize` systemd service; it does not build from source. Use `v1.0.1` instead if you prefer to include the tag prefix. The UI and API are served together on port 3001. Vocabulary sets remain in `data/sets` in the project directory.

Check the service with `sudo systemctl status memorize` and follow logs with `sudo journalctl -u memorize -f`. To install another release, rerun the installer with that version, for example `bash scripts/install-systemd.sh 1.0.2`.

This app has no authentication; keep it on a trusted private network and do not expose port 3001 directly to the internet.

## Prepare words from Oxford list

```sh
awk '{print $1}' <file>
```

Ask Claude: Add polish translation after coma. Add 1-3 common polish translations separated by semicolon