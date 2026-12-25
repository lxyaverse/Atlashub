# AtlasHub

AtlasHub is a modern educational and productivity platform that provides interactive learning modules, developer tools, notes, simulations, and utilities through a clean web interface.

## What's included

- **Interactive science and math labs** — a large collection of standalone HTML simulations covering physics, biology, chemistry, and medical topics (e.g. circuit simulations, projectile motion, cell membrane transport, PCR thermal cycling, pulse oximetry).
- **Math visualizers** — interactive tools for geometry, algebra, calculus, and statistics concepts (`physics-visualizer/Mathematics/`).
- **Physics visualizers** — mechanics, electromagnetism, optics, and thermodynamics demos (`physics-visualizer/`).
- **Games and utilities** — small browser-based games (chess, cricket, ludo, tic-tac-toe, carrom) and everyday tools.
- **Lab dashboard and viewer** — `index.html` provides a browser-style shell for launching individual modules; `viewer.html` displays multiple labs side by side.
- **Lab recommendation server** (`server.js`) — an Express + Model Context Protocol (MCP) server that indexes the local lab modules and recommends relevant simulations based on a search query. It also exposes a `/health` endpoint for deployment platforms.

## Getting started

```bash
npm install
npm start
```

This starts the server defined in `server.js` on port `3001` (or the `PORT` environment variable). Open `index.html` in a browser, or visit the served URL, to browse the available modules.

### CLI

```bash
node cli.js start     # Starts the MCP bridge and opens the web app
node cli.js inspect    # Launches the MCP Inspector for debugging the server
```

## Project structure

```
index.html                 Main lab browser / launcher UI
viewer.html                 Multi-tab lab viewer
server.js                   MCP + Express server (lab search/recommendation, /health)
cli.js                       Command-line entry point
physics-visualizer/          Physics and math visualizer modules
*.html (root)                Individual lab/simulation modules
netlify/edge-functions/       Netlify Edge Function for serverless MCP access
```

## Deployment

The project can run as a standard Node.js/Express app. Configuration for common hosts is included:

- `render.yaml` — Render.com web service configuration
- `railway.json` — Railway deployment configuration
- `netlify.toml` + `netlify/edge-functions/mcp.js` — Netlify Edge Function for the MCP endpoint

Set the `PORT` environment variable as required by your host; `server.js` reads it automatically. The `ATLASHUB_AUTO_OPEN` environment variable controls whether the server opens a browser tab automatically on start (useful for local development, and disabled by default in cloud environments).

## License

MIT
