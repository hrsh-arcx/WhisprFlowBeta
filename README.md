# BolSetu

**Your voice. Your independence.** BolSetu is a **Manifest V3 Chrome extension and a native Android app**, backed by a shared local Node.js server. Both clients assist with existing HTML portals and provide Scam Shield, voice autofill, an Identity Vault, and paired Family Co-Pilot review.

The website is a reviewer installation hub, two demonstration portals, and an optional browser family page. It is not the primary product. Android includes native home, speech, safety, review, vault and Family Co-Pilot screens around a Smart WebView.

## Run it from a GitHub clone

Prerequisite: Docker Desktop (Windows/macOS) or Docker Engine with Docker Compose (Linux), running in Linux-container mode.

~~~bash
git clone https://github.com/hrsh-arcx/WhisprFlowBeta.git
cd WhisprFlowBeta
docker compose up
~~~

Open **http://localhost:3000** for the **installation hub**. Download the Chrome extension there and install the Android APK using the instructions below. The first run downloads dependencies and builds the backend/extension. Wait for the “BolSetu is ready” message.

The repository includes the hackathon preview clients in **artifacts/BolSetu.apk** and **artifacts/BolSetu-Chrome.zip**. Keep these files when pushing to GitHub so a reviewer can clone, run Docker, and install both clients without building Android.

**No API key, account, database or .env file is required.** Review the product through the installed Chrome extension or Android app. The Docker server runs on port 3000. A browser-only fallback demonstration remains available at `/web-demo`.

If port 3000 is occupied:

~~~powershell
# PowerShell
$env:APP_PORT=3001
docker compose up
~~~

~~~bash
# macOS/Linux
APP_PORT=3001 docker compose up
~~~

Open http://localhost:3001 instead. Stop with Ctrl+C; remove the application container using `docker compose down`.

## Try the complete journey

1. Install the extension, then open **http://localhost:3000/portal/utility**.
2. Click the BolSetu toolbar icon or press **Alt+B**. Use the microphone or type in the trusted side panel.
3. Try: `Mera naam Rameshwar Prasad hai, consumer number chaar zero do nau ek ek zero`.
4. Add mobile, address, district and request type. “Banaras” resolves to the listed Varanasi option.
5. Try an invalid mobile number. Only that field needs repair.
6. Read and tick the declaration yourself.
7. Select **Review all details**, check every value, and choose **These details are right**.
8. Press **Submit request** yourself. The local portal produces a simulated receipt.
9. Open **http://localhost:3000/portal/scam** and activate the extension to see the fake urgent KYC page blocked before autofill.

No real electricity request, bank action, OTP verification, or payment takes place.

## Review with family

1. In the extension or Android elder screen, create a four-digit family pairing code.
2. On Android, choose **Help a family member** on the native home screen. The optional browser alternative is **http://localhost:3000/family**.
3. Enter a name and the code.
4. The elder accepts the joining person. The code alone never grants access to form details.
5. Keep the family page open. The elder sends the completed form summary.
6. Family selects **Approve details** or **Abort & lock**.
7. Approval unlocks the elder’s final manual action. Editing a field invalidates the approval. Abort locks that assistance session.

For a phone on the same Wi-Fi, open `http://<computer-LAN-IP>:3000/family`. Add this exact origin to `ALLOWED_ORIGINS` before starting, for example `ALLOWED_ORIGINS=http://192.168.1.20:3000`. The computer’s firewall must allow that port on the intended private network. `localhost` on a phone means the phone itself.

Plain LAN HTTP is suitable for typed-input and family-review demos. Browser microphone capture on a physical phone usually needs HTTPS; use the Android native microphone or a trusted HTTPS deployment for that use case. Chimes are best-effort browser audio, not background push notifications.

## What works without keys?

| Feature | Default local behavior |
|---|---|
| Home, demo portals and family page | Fully functional |
| Page scanning | Shared DOM bridge, up to 60 rendered controls |
| Explanation | Calm localized template for the owned utility demo |
| Extraction | Local parser for labeled names, consumer IDs, mobile numbers, address, district and request |
| Mixed spoken digits | English/Hindi words and Devanagari/Tamil numerals |
| Dropdown aliases | Validated against actual available options |
| Repair loop | Required-field prompts, invalid-value highlighting and correction |
| Scam Shield | Deterministic URL, secret-field and urgency checks |
| Family review | Socket.IO, explicit pairing, expiring immutable review |
| Identity Vault | Passphrase-encrypted IndexedDB on Chrome; secure device storage on Android |
| Browser voice | Available browser STT and TTS; availability depends on browser/device |
| Universal unfamiliar utterances | Optional Gemini; local rules ask for clarification when unsupported |

Hindi, Hinglish, English, Tamil and Bhojpuri dialogue resources are included. Bhojpuri uses a disclosed Hindi speech-recognition fallback. Installed device voices and browser recognition vary; native Bhojpuri STT/TTS is not claimed.

## Local Node development

Use Node.js 22.15 or later and npm.

~~~bash
npm ci
npm run dev
~~~

Open **http://localhost:5173**; Vite proxies API and Socket.IO traffic to port 3000.

For the exact production application:

~~~bash
npm ci
npm run build
npm start
~~~

Open **http://localhost:3000**. `npm run build` also builds the Chrome extension ZIP and Android DOM bridge.

## Optional Gemini and Gnani

Copy `.env.example` to `.env` only if you want connected providers. Every variable is documented there. Never commit real keys.

| Variable | Default / purpose |
|---|---|
| `HOST` | `0.0.0.0` |
| `PORT` | Application port, `3000` |
| `APP_PORT` | Docker host port, `3000` |
| `PLANNER_PROVIDER` | `auto`; set `rules` to force local extraction |
| `GEMINI_API_KEY` | Optional server-side Google API key |
| `GEMINI_MODEL` | Optional supported structured-output model ID; set with the key |
| `GNANI_API_KEY` | Optional server-side Gnani API key |
| `GNANI_STT_URL` | Gnani REST transcription URL |
| `GNANI_TTS_URL` | Gnani REST speech synthesis URL |
| `GNANI_VOICE` | Timbre v2.5 voice, default `Nalini` |
| `ALLOWED_ORIGINS` | Comma-separated exact additional web origins |

The optional speech adapter follows Gnani’s documented REST interface, including the `X-API-Key-ID` header. Browser recordings are converted in memory to mono 16 kHz WAV before transcription. The controlled recording pipeline requests noise suppression and uses a 2.5-second post-speech silence window with a manual stop button. Browser/device speech engines may impose their own endpointing.

The Gemini planner uses structured JSON and independent Zod/application validation. It has no executable tools or submission capability. If configuration is absent or a request fails, supported local extraction remains available.

Connected providers receive the speech/transcript and minimum necessary form context. Use synthetic data while demonstrating. These integrations require your own working provider account and are not required for startup.

References: [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output), [Gnani STT](https://docs.gnani.ai/api/STT/speech-to-text), [Gnani TTS](https://docs.gnani.ai/api/TTS/tts-inference).

## Chrome extension

1. Run `npm ci` and `npm run build`, or start the Docker application.
2. Download `/downloads/bolsetu-extension.zip` from the running application and extract it. A local Node build also creates `dist/extension`.
3. Open `chrome://extensions`, enable **Developer mode**, and select **Load unpacked**.
4. Select the extracted folder containing `manifest.json`.
5. Open a supported HTML form, then click the BolSetu toolbar icon or press **Alt+B**.
6. Use the trusted side panel for microphone, transcript, review and family pairing.

The extension defaults to `http://localhost:3000`. Open **Backend connection** in its side panel to connect to another local port or an HTTPS backend; Chrome asks for access to that backend when needed. Use the same backend address in the Android app. The extension requests temporary active-tab access; unsupported Chrome/internal pages cannot be scanned. The injected orb and page highlights are visual aids. The trusted side panel owns approval and credentials.

To test the extension against an owned portal, use **http://localhost:3000/portal/utility**. The scam training fixture is `/portal/scam`.

Native HTML inputs, selects and React controlled inputs are covered by browser tests. Custom Angular widgets, closed shadow roots, cross-origin frames and portal-specific flows may need adapters. The extension never calls `.click()` on Submit, Pay, Confirm or Verify OTP.

## Android companion

### Installable standalone APK — no Android Studio or Expo account

**Reviewers:** install the included **artifacts/BolSetu.apk**, or use **Download Android APK** on the installation hub. The command below is for rebuilding the APK from source.

From the repository root:

~~~bash
docker compose --profile android run --build --rm android-build
~~~

This uses an isolated JDK/Android SDK toolchain and writes **artifacts/BolSetu.apk** and its SHA-256 checksum. The APK includes its JavaScript bundle and does not need Metro or Expo Go. The first build downloads several gigabytes of Android SDK, Gradle and Maven dependencies; later builds reuse named Docker volumes. Native compilation stays on Docker’s Linux filesystem for Windows performance.

Start the backend with `docker compose up`. The installation hub automatically enables **Download Android APK** when the file exists. Alternatively, download the APK from the **Build installable Android app** GitHub Actions workflow artifact.

Install the APK on a compatible Android phone or emulator. On its **native home screen**:

1. Enter your computer’s LAN address (`http://192.168.x.x:3000`) or the emulator address (`http://10.0.2.2:3000`).
2. Tap **Connect to BolSetu**.
3. Choose an electricity/scam demo or enter an HTTPS portal address.
4. Use **Help a family member** for the native family pairing, field review, Approve and Abort screens.

This is a hackathon preview APK using the generated Android debug signing key for installation. Production distribution needs your own signing setup and device testing. The Docker build accepts the Android SDK license needed to compile the requested app.

For subsequent source-only changes, append `--resume` to the Docker command to reuse installed dependencies when their lockfile fingerprints match. Changed lockfiles automatically trigger a clean dependency installation.

### Native source development

The Expo/React Native client is in `apps/mobile`. It uses a native microphone, native captions/review, secure device storage, haptics, a Smart WebView, and the same generated DOM bridge and core policy code.

Prepare from the repository root:

~~~bash
npm ci
npm run build
npm run mobile:install
~~~

Then, with Android Studio, an Android SDK and the Expo-supported JDK installed:

~~~bash
cd apps/mobile
npx expo run:android
~~~

This creates a **development build**; Expo Go alone cannot provide the native speech-recognition module. For subsequent sessions use `npm start` inside `apps/mobile`.

The emulator default server is `http://10.0.2.2:3000`. On a physical phone set the computer’s LAN address on the native home screen. The native client supplies `/portal/utility` and `/portal/scam`; it can also open an HTTPS portal entered by the user.

To build a development APK after Expo has generated the Android project (this development variant needs Metro):

~~~powershell
# Windows, from apps/mobile
cd android
.\gradlew.bat assembleDebug
~~~

~~~bash
# macOS/Linux, from apps/mobile
cd android
./gradlew assembleDebug
~~~

The result is `app/build/outputs/apk/debug/app-debug.apk`. Use the standalone Docker build above for a bundled preview APK. Production distribution requires your own Android signing setup. Generated native projects and signing credentials are excluded from Git; the three packaged preview files in `artifacts` are intentionally included.

Cleartext traffic is enabled for local development. Before production distribution, restrict network policy, configure HTTPS, review portal compatibility and perform a physical-device safety/accessibility audit.

## Safety boundaries

- Scam rules run locally before BolSetu writes and again on the backend before planning/review.
- “No known warning signals” is an assessment, not a guarantee that a website is safe.
- Passwords, OTPs, UPI PINs and card secrets are excluded from autofill, family summaries and the vault.
- Consent/declaration checkboxes require the user’s own action.
- Approval belongs to one document, form state and field summary; changes invalidate it.
- Pairing codes expire after five minutes; reviews expire after two minutes; sessions expire after 30 minutes.
- Role-bound random bearer tokens authenticate REST and Socket.IO operations.
- The server holds personal review data in expiring process memory. Restarting invalidates sessions.
- No raw audio, transcript or form-value logging is enabled. The vault is local and opt-in.
- An overlay cannot sandbox hostile website JavaScript. Strong scam detection freezes assistance and shows a trusted warning; do not rely on it as an antivirus or bank guarantee.
- Real portal submission, CAPTCHA, login, payment and authentication remain manual.

## Verification

~~~bash
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
~~~

Unit/integration tests cover normalization, known-option matching, secret-field refusal, scams, authentication, role boundaries, pairing privacy, abort, stale approvals and replay prevention.

Browser tests cover real React inputs, typed/sample extraction, repair, the final manual gate, family review, scam blocking, downloads and responsive layout. Browser tests intentionally use synthetic data and do not require microphone permissions or external providers.

GitHub Actions builds and tests from a fresh checkout and starts Docker with no `.env` file.

## Repository map

~~~text
apps/web             Installation hub, demo portals, optional browser companion and family UI
apps/server          Fastify API, optional Gemini/Gnani providers, session and approval authority
apps/extension       Manifest V3, content bridge, trusted side panel, Android bridge bundling
apps/mobile          Native Android home, Smart WebView, speech, vault and family review
packages/core        Contracts, scam rules, extraction, normalization and dialogue resources
packages/dom-bridge  Stable IDs, safe field writes, highlighting, manual submission gate
packages/speech      Browser speech fallback and controlled recording
tests                Unit, API and browser journey tests
implementation.md    Original implementation plan
~~~

## Put it on GitHub

The project repository is [hrsh-arcx/WhisprFlowBeta](https://github.com/hrsh-arcx/WhisprFlowBeta). Keep it public for hackathon review and include both lockfiles and the three preview artifact files named above. Do not upload `node_modules`, `.env`, signing keys, `dist` or `.cache`. The preview APK is intentionally included for easy hackathon review; production binaries should use a release distribution channel.

The first reviewer action remains: **`docker compose up` → http://localhost:3000**.
