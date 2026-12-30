# Sorting Visualizer

A standalone React app for comparing Bubble, Quick, Insertion, Merge and Selection Sort on one shared array. Django returns an ordered list of steps and operation totals. Each card replays its own steps with the shared playback hook and controls.

## Local development

Use Node.js 24 and npm. The sorting endpoint is part of the [Portfolio Django project](https://github.com/JesseVahlfors/Portfolio_project). See the [sorting API contract](https://github.com/JesseVahlfors/Portfolio_project/blob/2e4662281d1b7218db10fd1355eb8c162875d506/docs/sorting-api.md) for request and response examples and the CORS settings.

1. Start the Portfolio Django app locally on `127.0.0.1:8000` with `SORTING_CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173`. Use the exact React origin, including its scheme and port.
2. In this repository, create `.env.local` with the full sorting endpoint URL.

   ```dotenv
   VITE_SORTING_API_URL=http://127.0.0.1:8000/api/sorting/sort/
   ```

3. Install dependencies and open `http://127.0.0.1:5173/` after Vite starts.

   ```sh
   npm ci
   npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
   ```

Vite development defaults to the loopback API URL above. Set `VITE_SORTING_API_URL` before building the static app. Vite embeds the public URL in the bundle and writes the build to `dist/`.

## Checks

```sh
npm run lint
npm test
npm run build
```

The focused tests use mocked API responses and fake timers. They run without Django. GitHub Actions performs a clean install and runs all three checks.
