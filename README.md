# AtlasHub

AtlasHub is a library of interactive physics, chemistry, biology and math simulations for JEE and NEET classrooms. Teachers open a simulation on the classroom screen and change values live; students open the same simulation at home.

## What's included

- **Home page** (`index.html`): AtlasHub OS, a browser-style desktop. Search covers every lab page plus Wikipedia. Built-in apps:
  - **Lab library** with favourites, and **notes for each lab** (toolbar note button; download them all as a text file).
  - **Calculator** with degrees/radians, history, and JEE/NEET constants (g, c, h, G, Nₐ, k_B, ε₀, μ₀ and more) you can use by name, such as `h*c/500E-9`.
  - **Whiteboard** with pen, highlighter, eraser, colours, plain, graph or lined paper, undo, and Save picture (PNG).
  - **Exam planner**: a countdown to your exam date and a task list. Both also show on the home screen.
  - **Study timer** that counts finished focus minutes and shows the time left in the browser tab title.
  - A word processor, a receipt maker and a timetable.
- **Quick actions** (`Ctrl+K`): one box to open any lab, app or action. Closed tabs come back with `Alt+Shift+T`, a middle-click closes a tab, and the link button copies the address of the open lab to share with a class.
- Tabs, drafts, notes, the planner, the whiteboard and settings are remembered on the device.
- **Chapter index** (`chapters.html`): simulations organised by NCERT Class 11 and 12 chapters, with Class and Subject filters and search. Built to be readable on a projector.
- **Catalog** (`catalog.json`): the single list of simulations, with chapter, class, subject, keywords and links. `chapters.html` and the lab search are built from it (via the generated `catalog.js`), and Synapse AI reads it to show "See it live" links. After editing it, run `npm run catalog` (checks that every page and tab exists, then regenerates `catalog.js`); `npm run catalog:check` fails if `catalog.js` is out of date.
- **Simulations**: standalone HTML pages in the project root. Some pages hold several simulations behind tabs; link to one with `?tab=<name>`, for example `derivatives.html?tab=derivatives`.
- **Shared script** (`atlas.js`): loaded by every page. Handles `?tab=` deep links, opens each page on the simulation it is named after, remembers a coaching centre from `?centre=<name>`, and sends usage to Umami once you paste a website ID into it.
- **More labs**: `Physics Lab Dashboard.html`, `Math Lab Dashboard.html` and `medicof all.html` (medical and clinical labs).
- **Lab viewer** (`viewer.html`): shows several labs side by side.
- **Lab recommendation server** (`server.js`): an Express + Model Context Protocol (MCP) server that indexes the lab pages and recommends relevant simulations for a search query. It also exposes a `/health` endpoint for deployment platforms.

## Usage tracking

1. Create a free website in Umami Cloud (https://umami.is) and copy its website ID.
2. Paste it into `UMAMI_WEBSITE_ID` at the top of `atlas.js` and deploy.
3. Give each coaching centre its own link, such as `https://<your-site>/?centre=ace-sikar`. Every simulation opened in that browser afterwards is recorded as an `open-simulation` event with the page, tab and centre.

## Getting started

```bash
npm install
npm start
```

This starts the server defined in `server.js` on port `3001` (or the `PORT` environment variable). Then open `http://localhost:3001/labs/index.html`. The home page has to be served like this; opening the file directly will not work.

### CLI

```bash
node cli.js start     # Starts the MCP bridge and opens the web app
node cli.js inspect    # Launches the MCP Inspector for debugging the server
```

## Project structure

```
index.html                 AtlasHub OS (home page)
os.js, os-ui.js, os-data.js  Home page code: tabs and search, apps and settings, saved data
os-tools.js                Calculator, whiteboard and exam planner
os-palette.js              Quick actions (Ctrl+K)
os-dom.js                  Small page helpers shared by the home page modules
os.css                     Home page styles, generated: run `npm run css` after changing its classes
chapters.html              Chapter index for JEE/NEET classes
atlas.js                   Shared script: ?tab= deep links, centre links, Umami tracking
viewer.html                 Multi-tab lab viewer
server.js                   MCP + Express server (lab search/recommendation, /health)
cli.js                       Command-line entry point
*.html (root)                Individual lab/simulation modules
netlify/edge-functions/       Netlify Edge Function for serverless MCP access
```

## Deployment

The project can run as a standard Node.js/Express app. Configuration for common hosts is included:

- `render.yaml` — Render.com web service configuration
- `railway.json` — Railway deployment configuration
- `netlify.toml` + `netlify/edge-functions/mcp.js` — Netlify Edge Function for the MCP endpoint

Set the `PORT` environment variable as required by your host; `server.js` reads it automatically. The `ATLASHUB_AUTO_OPEN` environment variable controls whether the server opens a browser tab automatically on start (useful for local development, and disabled by default in cloud environments).

## Credits

The simulation pages, the MCP lab-search server (`server.js`) and the multi-tab viewer in this repository were created by **shree12345667 (Shree Kale)** as part of the ClonMed, ClonMedic and Clonverse projects: https://github.com/shree12345667/ClonMed. They are used here under the MIT licence, and the author's copyright notice is kept in `LICENSE`. Please credit the author when you reuse them.

What this repository adds on top: the NCERT chapter index (`chapters.html`), the home page search, lab library, study timer and settings, the catalog and its build script (`catalog.json`, `scripts/build-catalog.mjs`), the shared script (`atlas.js`) with deep links and usage tracking, and the cleanup of duplicate and unrelated pages.

This repository is not the original project. For the original work, visit the repositories above.

## License

MIT. See `LICENSE`. Original lab code Copyright (c) 2026 shree12345667; portions Copyright (c) 2026 AtlasHub contributors.
