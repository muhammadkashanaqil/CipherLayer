# CipherLayer · AES-256-GCM Visualizer

This update adds an interactive AES-256-GCM lesson alongside the existing six classical cipher visualizers. It leaves the Cipher Lab unchanged. The original Phase 6D cryptanalysis requirement remains open.

## Install on the merged frontend

Use a clean branch based on the version of main that includes the Phase 6 frontend and Phase 7 deployment. Save local changes before copying. In the repository root, you should see frontend, backend and docs.

1. Extract the archive into a temporary folder.
2. Copy only the included frontend folder into the repository root, merging folders and replacing matching files. Keep all other files. Do not remove the existing frontend directory.
3. Check that the new directory is frontend/src/components/visualizer/aes. A nested frontend/frontend directory means the copy went one level too deep.
4. From the repository root, run the following commands with Node.js 24. If you already have the dependencies installed, you can skip npm ci.

```sh
cd frontend
npm ci
npm test
npm run build
npm run dev
```

The new lesson runs locally in the browser on HTTPS or localhost. Existing classical visualizers still require the configured FastAPI server. No dependency, server, database, secret or deployment configuration changes are required.

## Check the lesson

1. Open [the AES lesson](http://localhost:5173/visualizer?cipher=aes-gcm) or follow the link from Learn. Choose Visualize AES.
2. Select Counter, then Block 2. In AES rounds, try Play, Pause, the slider, the round selector and a byte in the After matrix. Round 14 skips MixColumns.
3. Open XOR to inspect individual bytes. In Tag, use the GHASH step selector. Select Result to see the ciphertext and tag checked against Web Crypto.
4. Choose Decrypt this sample, check the Tag step and compare the recovered text in Result with the original. Try a second sample containing non-English text.
5. Switch to Classical ciphers and try an existing example. The related server connection must be online for this check.

## What gets updated

The existing Visualizer and Learn pages gain navigation to the AES example. Shared PlayerControls gains responsive transport buttons and pauses when you move through a trace manually. The new aes folder contains the lesson, trace helpers and automated tests.

## Teaching scope

Use practice text only. The page shows the randomly generated 256-bit example key and uses a fresh 96-bit nonce. Messages allow 1–64 UTF-8 bytes, and optional public header data allows 0–32 bytes. Text stays in the tab. The app may still perform its usual API health check.

Web Crypto checks each educational trace and authenticates the sample before returning the decrypted text. GCM uses forward AES for the counters in both directions. The 56 operations include the initial key addition, 13 full rounds and the final round. The classroom implementation exposes intermediate values and must never process real file keys or passwords.

Standards used for the lesson are [FIPS 197](https://doi.org/10.6028/NIST.FIPS.197-upd1) and [NIST SP 800-38D](https://doi.org/10.6028/NIST.SP.800-38D).

## Review before merging

Return to the repository root and run git status --short. Expect only the two changed pages, the shared player controls and the new aes folder. Keep local environment files out of the commit. To undo this update on a clean branch, revert the update commit.
