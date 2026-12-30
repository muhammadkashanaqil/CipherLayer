# CipherLayer frontend

Complete replacement for the frontend at main commit `0499c83`. The app uses React 19, TypeScript, Vite, Tailwind, Manrope and Lucide. The backend and Supabase schema are unchanged.

## Install on the existing branch

Start from a clean Git working tree. Save uncommitted frontend work and copy any local environment files somewhere outside the repo first. The ZIP includes only the frontend source and an example environment file.

```bash
git fetch origin
git switch feature/frontend-foundation
git merge --ff-only origin/main
```

If the fast-forward fails, check for different local commits before continuing. Keep the existing Git clone. Replace its frontend folder with the extracted frontend folder. The resulting path should be `frontend/package.json`. Restore your original `frontend/.env.local`. Leave the backend folder and its environment files in place.

Use Node.js 24 and npm. Start the existing FastAPI server on port 8000 using your usual backend environment. In another terminal at the project root, run these commands.

```bash
cd frontend
npm ci
npm run dev
```

Open [the local app](http://localhost:5173). The API defaults to `http://localhost:8000`. For another server, set `VITE_API_URL` to its origin without the `/api` suffix, then restart Vite. The backend must allow your frontend origin. Vite variables are public. Database credentials belong only on the backend.

## Pages

| Path | Features |
| --- | --- |
| / | File processing diagram, encryption and decryption flow, tool links and API status |
| /encrypt | File encryption, download, decryption, header inspection and keyboard reordering |
| /visualizer | Six interactive cipher views with step playback |
| /lab | Six guided experiments, editable messages, predictions, round trips and letter-count comparisons |
| /learn | Worked examples, file protection concepts, five-question quiz and links to matching tools |
| /activity | Shared statistics, usage charts, average times, error summary, filtered recent operations and refresh |

### Lab scope

Phase 6D in this build is a supplied-key teaching lab. The original plan's unknown-key recovery and attack features are excluded. The page calls the existing Visualizer API twice per run. Each request can appear as a Visualize event in Activity. The progress count is local to the current Lab session. The message limit keeps prepared examples inside the API's 200-letter limit.

In the Lab, try Playfair with the default message. Predict “Different letters” and run the experiment. The final X completes a pair. The restored file workflow separately tracks lengths so this classroom effect does not change original file bytes.

### Activity and privacy

The dashboard uses the existing summary and recent endpoints. Its data covers the whole service. When the database is disabled, the dashboard explains this and the other tools remain available. A short delay before new events appear is normal. Select Refresh after running an operation. The page does not store experiment inputs or keys in local storage.

File processing happens on the server. Large uploads may use temporary storage. Use non-sensitive samples for classroom demos. Review access to shared operation metadata before public deployment.

## Checks

Run from the frontend folder. Integration tests send synthetic operations to the configured server. A local test server with a disposable database avoids adding test events to shared statistics.

```bash
npm test
npm run build
npm run test:integration
```

The final command requires the backend. The build runs the TypeScript check and creates `dist/`. Vercel can use the existing rewrite in `vercel.json`.

## Commit the reviewed frontend

From the repository root, check the diff and confirm the staged paths exclude local secrets before committing.

```bash
git add -- frontend
git diff --cached --stat
git commit -m "Add guided Cipher Lab, Learn, Activity and frontend updates"
git push -u origin feature/frontend-foundation
```

Open a new pull request into main. The earlier PR #6 is already merged.
