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

## Build and run

```sh
npm run build
npm start
```

The production server serves the built app and API on port 3001 by default. Set `PORT` to change the port.
