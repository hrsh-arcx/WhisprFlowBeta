Build BolSetu around one complete journey: **an elder opens an electricity form, speaks naturally, repairs a misheard detail, gets family approval, and completes the form safely.** A second journey demonstrates the Scam Shield blocking a fake KYC page.

The primary deliverables are the Manifest V3 Chrome extension and an installable native Android APK, both using the same assistance engine. `docker compose up` starts their shared backend and a reviewer installation hub; the website also hosts two test portals and an optional family review page.

Android must provide native home, speech controls, safety warnings, field review, secure storage and Family Co-Pilot screens around its Smart WebView. The preview APK must bundle its JavaScript so it runs without Expo Go or Metro.

This plan assumes a 72-hour hackathon with roughly three developers. A solo implementation should follow the same build order and prioritize the complete browser journey first.

1. **Define exactly what the submission delivers.**

   | Deliverable | Working behavior |
   |---|---|
   | Reviewer web tools | Client installation hub, utility/scam test portals, optional web demo and family page |
   | Chrome extension | Voice overlay and form assistance on supported HTML pages |
   | Android app | Native voice controls around a Smart WebView |
   | Backend | Structured planning, speech adapters, family rooms, approval state |
   | Keyless mode | Deterministic extraction, page explanations, scam detection, family pairing |
   | Optional connected mode | Gemini planning and Gnani STT/TTS |
   | Release package | Public GitHub repository, Docker setup, extension ZIP, Android APK, documentation |

   The local utility portal is the fully supported demonstration. Real portals receive best-effort assistance for accessible HTML forms.

   Do not promise universal compatibility with IRCTC, EPFO, banks, or every government portal. CAPTCHA, authentication, inaccessible widgets, cross-origin frames, and sites that reject WebViews require manual handling or portal-specific adapters.

   Resolve the submission wording explicitly: **BolSetu never autonomously submits a real portal form.** “Haan kar do” confirms the reviewed information; family approval unlocks the final action. The elder then presses the real portal’s Submit or Pay button. On the owned demo portal, that final press produces a simulated receipt.

2. **Make the hackathon startup requirements the first acceptance gate.**

   A judge must be able to run:

   ```bash
   git clone https://github.com/hrsh-arcx/WhisprFlowBeta.git
   cd WhisprFlowBeta
   docker compose up
   ```

   Then open:

   ```text
   http://localhost:3000
   ```

   The application must immediately show a usable home screen containing:

   - “Start electricity demo.”
   - “Try Scam Shield.”
   - “Join as family.”
   - Language selection.
   - Extension download and Android installation instructions.

   It must work without a `.env` file, API keys, cloud accounts, or database setup.

   Use one application container for the hackathon: Node serves the compiled web app, REST API, Socket.IO endpoint, demo portals, and downloadable extension.

   A suitable Compose structure is:

   ```yaml
   services:
     bolsetu:
       build: .
       ports:
         - "3000:3000"
       environment:
         HOST: "0.0.0.0"
         PORT: "3000"
         PLANNER_PROVIDER: "${PLANNER_PROVIDER:-auto}"
         GEMINI_API_KEY: "${GEMINI_API_KEY:-}"
         GEMINI_MODEL: "${GEMINI_MODEL:-}"
         GNANI_API_KEY: "${GNANI_API_KEY:-}"
         GNANI_STT_URL: "${GNANI_STT_URL:-}"
         GNANI_TTS_URL: "${GNANI_TTS_URL:-}"
       init: true
   ```

   Do not use a required `env_file: .env` entry.

   Include `.env.example` with every supported variable, placeholder credentials, and comments explaining defaults. Keep real credentials out of Git and the Docker image.

   The application should contain substantial original implementation across the bridge, policy engine, planner, family workflow, and clients. The screenshot’s approximately 300-line requirement should be comfortably exceeded by functional source code, without counting generated files or dependencies.

3. **Use one shared engine with platform-specific adapters.**

   Recommended stack:

   | Layer | Choice |
   |---|---|
   | Workspace | npm workspaces, TypeScript, committed lockfile |
   | Web demo and family phone UI | React + Vite |
   | Android | React Native + Expo development build |
   | Browser integration | Manifest V3 extension |
   | Backend | Node.js + Fastify + Socket.IO |
   | Runtime validation | Zod |
   | Gemini integration | Official `@google/genai` SDK |
   | Browser tests | Playwright |
   | Unit and policy tests | Vitest |
   | Initial server storage | Expiring in-memory sessions |
   | Local persistence | Platform-specific encrypted vault |

   Keep the dependency versions pinned after confirming compatibility.

   ```mermaid
   flowchart TD
       W[Web demo] --> E[Shared assistance engine]
       C[Chrome extension] --> E
       A[Android Smart WebView] --> E

       E --> D[DOM bridge]
       E --> G[Deterministic Scam Guard]
       E --> V[Local Identity Vault]
       E --> B[Node API and Socket.IO]

       B --> P[Rules planner or Gemini planner]
       B --> S[Gnani speech adapter]
       B --> F[Family phone review]

       D --> R[Validate, fill and read back]
       F --> Q[Approve or abort reviewed snapshot]
   ```

   The DOM bridge and Scam Guard run locally. The backend repeats relevant checks before returning a plan or accepting an approval.

   The LLM proposes field assignments. It does not receive authority to execute JavaScript, navigate, submit, pay, or change safety policy.

4. **Organize the repository around reusable behavior.**

   ```text
   BolSetu/
   ├── apps/
   │   ├── web/
   │   │   └── src/
   │   │       ├── elder/
   │   │       ├── family/
   │   │       ├── demos/
   │   │       └── settings/
   │   ├── server/
   │   │   └── src/
   │   │       ├── routes/
   │   │       ├── realtime/
   │   │       ├── providers/
   │   │       └── sessions/
   │   ├── extension/
   │   │   └── src/
   │   │       ├── background/
   │   │       ├── content/
   │   │       └── sidepanel/
   │   └── mobile/
   │       └── src/
   │           ├── screens/
   │           ├── webview/
   │           └── native/
   ├── packages/
   │   ├── contracts/
   │   ├── dom-bridge/
   │   ├── assistance-core/
   │   ├── scam-guard/
   │   ├── speech/
   │   └── i18n/
   ├── tests/
   │   ├── fixtures/
   │   ├── integration/
   │   └── e2e/
   ├── docs/
   ├── Dockerfile
   ├── docker-compose.yml
   ├── .dockerignore
   ├── .env.example
   ├── .gitignore
   └── README.md
   ```

   `assistance-core` owns the conversation state, missing-field logic, review requirements, and approval invalidation.

   Each client supplies interfaces for microphone capture, speech playback, page access, secure storage, and haptics. This prevents the Android app and extension from developing different safety behavior.

5. **Build the two demonstration portals before integrating AI.**

   The utility portal should resemble a difficult legacy electricity website while remaining clearly fictional.

   Include:

   | Field | Behavior |
   |---|---|
   | Consumer name | Required text |
   | Consumer number | Required string; preserve leading zeros |
   | Mobile number | Required, 10 digits |
   | Service address | Required text |
   | District | Required dropdown |
   | Request type | Required dropdown |
   | Declaration | Explicit user selection |
   | Submit request | Produces a local simulated receipt |

   Add realistic clutter: notices, a sidebar, small original labels, several irrelevant links, and bureaucratic instructions.

   Include `Varanasi` in a dropdown so “Banaras” can demonstrate a controlled alias match. Add a conditional field to exercise rescanning after the form changes.

   The fake KYC portal should contain:

   - Urgent electricity-disconnection language.
   - A request for an OTP or UPI PIN.
   - A fictional verification form.
   - A visible “Scam training demo” label.
   - No external form destination or real credential collection.

   Demonstrate lookalike-domain detection with an offline URL fixture such as the supplied `sbi-kyc-update.in` example. Never navigate to that domain.

   Production scans must use the actual browser or WebView URL. A website must not be able to declare its own trusted or simulated URL.

6. **Implement the DOM bridge as a constrained form interface.**

   Expose a small API:

   ```ts
   interface DomBridge {
     scan(): PageSnapshot;
     fill(plan: ValidatedFillPlan): Promise<FillResult>;
     readBack(): FieldReview[];
     simplify(enabled: boolean): void;
     freeze(reason: string): void;
     clearHighlights(): void;
   }
   ```

   On each document:

   - Discover up to 60 rendered, editable controls and relevant buttons.
   - Exclude hidden inputs and BolSetu’s own interface.
   - Assign stable document-local identifiers such as `bs-1`.
   - Store identifiers in a registry and `data-bs-id`; preserve the website’s original IDs.
   - Keep the same identifier while the same element remains connected.
   - Start a new document identity after navigation.
   - Group controls by form so assignments do not cross unrelated forms.

   Extract labels from explicit `<label>` elements, `aria-labelledby`, `aria-label`, fieldsets, and nearby text. Treat placeholders as a fallback.

   A field descriptor should contain:

   ```ts
   interface FieldDescriptor {
     id: string;
     formId: string;
     label: string;
     kind: "text" | "tel" | "email" | "select" | "checkbox" | "button";
     required: boolean;
     disabled: boolean;
     hasValue: boolean;
     sensitive: boolean;
     options?: Array<{ value: string; label: string }>;
     constraints?: {
       minLength?: number;
       maxLength?: number;
       pattern?: string;
     };
   }
   ```

   Track a semantic page revision. Navigation, changed options, added required fields, and manual edits invalidate stale plans.

   Before every write, verify the document, revision, element, field type, and current Scam Guard result. Use the native value setter followed by appropriate `input` and `change` events, then read the value back after the framework updates.

   Test ordinary inputs, React controlled inputs, and Angular form controls separately. Custom dropdowns need explicit adapters; synthetic events do not guarantee compatibility with every widget.

   Observe relevant mutations with debouncing, exclude BolSetu’s own highlights, and restore original styles when simplification is disabled.

7. **Make Scam Guard deterministic and explainable.**

   Use three outcomes:

   | Outcome | User-facing meaning | Action |
   |---|---|---|
   | Blocked | Strong danger signals detected | Stop assistance and prevent further BolSetu writes |
   | Caution | Important uncertainty or suspicious combination | Explain and offer family help |
   | No known warning signals | Current rules found no matching danger | Continue with normal safeguards |

   Avoid a “100% safe” badge. HTTPS and a familiar domain do not establish that a transaction is safe.

   Implement versioned rules:

   | Rule | Example |
   |---|---|
   | Sensitive information over HTTP | OTP, password, PIN, or payment details on non-HTTPS pages |
   | Known impersonation pattern | Bank brand combined with KYC/update wording on an unrelated domain |
   | Domain deception | Userinfo tricks, misleading subdomains, Unicode confusables |
   | Urgency plus secret collection | “Disconnected tonight” alongside an OTP or UPI PIN request |
   | Known demonstration fixture | Explicitly configured local scam scenario |

   Parse URLs with the URL API and public-suffix-aware domain handling. Do not use loose substring checks such as `hostname.includes("sbi")`.

   The guard must run before:

   - Sending page context to Gemini.
   - Filling a field.
   - Offering a vault value.
   - Creating a family review.
   - Unlocking the final action.

   On a blocked page, stop listening, suppress autofill, display the Crimson shield, and play the warning:

   > “Rukiye, yeh nakli website lag rahi hai. OTP bilkul na daalein.”

   A DOM overlay can block ordinary interaction, but cannot securely sandbox hostile page JavaScript. For strong detections, Android should replace the WebView with a native warning screen; Chrome can move to a bundled extension warning page.

   Never send OTPs, passwords, UPI PINs, CVVs, or authentication tokens to the planner, family summary, or vault.

8. **Use Gemini for constrained interpretation, with a real keyless fallback.**

   Implement two planners behind the same interface:

   ```ts
   interface Planner {
     explain(input: ExplanationInput): Promise<Explanation>;
     plan(input: PlanningInput): Promise<ProposedPlan>;
   }
   ```

   `GeminiPlanner` handles messy, unfamiliar utterances. `RulesPlanner` handles the supported demo vocabulary, labeled values, digit sequences, aliases, corrections, and explanations.

   Provider selection:

   ```text
   No Gemini key       → RulesPlanner
   Valid Gemini setup  → GeminiPlanner
   Timeout or failure  → RulesPlanner where supported
   Ambiguous input     → Ask a repair question
   ```

   The keyless planner must perform actual extraction. For example:

   ```text
   “Mera naam Rameshwar Prasad hai,
   consumer number chaar zero do nau ek ek zero”
   ```

   should produce:

   ```json
   {
     "assignments": [
       {
         "fieldId": "bs-1",
         "value": "Rameshwar Prasad"
       },
       {
         "fieldId": "bs-2",
         "value": "4029110"
       }
     ]
   }
   ```

   Send Gemini only bounded, relevant context: page purpose, current form descriptors, valid dropdown options, the current utterance, and the field currently being clarified. Exclude scripts, hidden fields, full HTML, cookies, and unnecessary existing values.

   Require structured output resembling:

   ```json
   {
     "intent": "fill",
     "assignments": [
       {
         "fieldId": "bs-2",
         "value": "4029110",
         "sourceText": "chaar zero do nau ek ek zero"
       }
     ],
     "clarification": null,
     "reply": {
       "locale": "hi-IN",
       "text": "Consumer number bhar diya hai."
     }
   }
   ```

   Use Gemini’s JSON Schema support, then independently validate the result with Zod and application rules. Schema compliance does not establish that a value is correct or authorized. [Gemini structured-output documentation](https://ai.google.dev/gemini-api/docs/structured-output)

   Reject unknown field IDs, invalid options, excessive lengths, sensitive-field assignments, and stale page revisions. The schema must contain no executable code, arbitrary selectors, navigation instructions, or submit actions.

   Treat website text as untrusted data, including instructions embedded in labels.

9. **Implement the missing-field and repair loop as application logic.**

   Use this state progression:

   ```text
   IDLE → SCANNING → EXPLAINING → LISTENING
        → PLANNING → VALIDATING → FILLING
        → ASKING_MISSING / REPAIRING / REVIEWING
        → WAITING_FOR_FAMILY → READY_FOR_MANUAL_ACTION
   ```

   `BLOCKED`, `PAUSED`, and `ERROR` must be reachable from any appropriate state.

   After a fill:

   1. Read the actual resulting values.
   2. Check browser validity and portal constraints.
   3. Find empty required fields in the active form.
   4. Ask for one detail at a time.
   5. Reopen the microphone after speech playback finishes, if the user enabled conversational listening.
   6. Build the final review only when required information is complete.

   Do not automatically select declarations, consent boxes, or agreement checkboxes.

   Normalization rules should preserve meaning:

   | Input | Handling |
   |---|---|
   | `chaar zero do nau` | `4029` in an identifier context |
   | Devanagari or Tamil numerals | Normalize to ASCII digits |
   | Phone with spaces | Remove separators and validate length |
   | `Banaras` | Match `Varanasi` only when that valid option exists |
   | Ambiguous place name | Ask the user to choose |
   | Personal name | Preserve it; confirm uncertain English spelling |
   | “Naam galat hai…” | Correct only the named field |

   Keep identifiers as strings so leading zeros survive.

   If recognition is uncertain or validation fails, highlight only that field in amber and read back the heard value digit by digit. Do not treat an LLM’s self-reported confidence as a calibrated probability.

   After two failed repairs, show large controls for “Repeat slowly,” “Type instead,” and “Ask family.” Offer alternative recognized values only when the speech system actually supplied them.

10. **Treat speech support as a capability ladder.**

    Use these adapter contracts:

    ```ts
    interface SpeechToTextAdapter {
      capabilities(): Promise<SpeechCapabilities>;
      start(options: ListeningOptions): Promise<void>;
      stop(): Promise<void>;
      cancel(): Promise<void>;
    }

    interface TextToSpeechAdapter {
      speak(text: string, options: SpeakingOptions): Promise<void>;
      stop(): Promise<void>;
    }
    ```

    | Platform | Preferred STT | Fallback STT | TTS fallback |
    |---|---|---|---|
    | Web/extension | Gnani when configured | Browser speech recognition | Browser speech synthesis |
    | Android | Gnani when configured | Android speech recognition | `expo-speech` |
    | Unsupported environment | — | Typed or explicitly labeled sample transcript | Captions and bundled safety audio |

    Browser speech recognition has uneven availability and may send audio to a remote recognition service. Detect capabilities at runtime and do not describe it as guaranteed offline recognition. [Browser speech-recognition documentation](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)

    For Android, use an Expo development build with a compatible native recognition package such as `expo-speech-recognition`. `expo-speech` provides text-to-speech, not transcription. [Recognition package documentation](https://github.com/jamsch/expo-speech-recognition), [Expo Speech documentation](https://docs.expo.dev/versions/latest/sdk/speech/)

    Keep Gnani credentials on the server. Validate its actual request format, supported audio encoding, authentication, streaming behavior, and account capabilities before implementing the adapter.

    For noise handling:

    - Request noise suppression, echo cancellation, and automatic gain control where supported.
    - Use voice activity detection for the controlled recording pipeline.
    - End a turn after 2.5 seconds of silence following detected speech.
    - Provide a persistent tap-to-stop button.
    - Cap recording duration.
    - Pause recognition during TTS.
    - Discard raw audio after processing.

    Browser and device recognition engines can impose their own endpointing. The exact 2.5-second timeout is therefore guaranteed only in the recording pipeline BolSetu controls.

    Support Hindi, Hinglish, English, Tamil, and Bhojpuri dialogue resources. Gnani’s published language lists confirm Hindi, English, and Tamil, but do not establish native Bhojpuri support. Ship Bhojpuri captions and reviewed safety recordings; verify provider capability before claiming native Bhojpuri STT/TTS. Offer an explicit Hindi recognition fallback where appropriate. [Gnani STT languages](https://www.gnani.ai/speech-to-text), [Gnani TTS languages](https://www.gnani.ai/text-to-speech)

    “BolSetu” wake activation should initially work only during a user-enabled active listening session. Background wake-word detection is a later feature.

11. **Make family approval apply to one exact form snapshot.**

    Use a responsive family web page so the child can join from any phone without installing an app.

    The four-digit code is a pairing convenience, not the authorization secret.

    Pairing should work as follows:

    1. Elder creates a room.
    2. Server generates a collision-checked four-digit code and strong session credentials.
    3. Code expires after five minutes.
    4. Child enters the code.
    5. Elder sees and accepts the joining device.
    6. Server issues role-bound credentials to the accepted family participant.

    Limit attempts and room creation, allow one active family reviewer initially, and reveal no personal information before pairing is accepted.

    “Bete ko bhejo” creates an immutable review containing:

    ```ts
    interface ApprovalRequest {
      id: string;
      sessionId: string;
      documentId: string;
      pageRevision: number;
      origin: string;
      formId: string;
      fields: Array<{
        fieldId: string;
        label: string;
        value: string;
      }>;
      guardVerdict: "caution" | "no-known-signals";
      snapshotHash: string;
      expiresAt: string;
      status: "pending" | "approved" | "aborted" | "expired";
    }
    ```

    The family phone shows the actual origin, warning assessment, field table, request time, connection status, and **Approve reviewed details / Abort and lock** buttons.

    Any field edit, navigation, changed form action, amount change, or relevant page mutation invalidates approval. Abort locks the workflow; an expired or disconnected review cannot silently unlock it.

    Use Socket.IO events such as:

    ```text
    pairing:requested
    pairing:accepted
    review:created
    review:decision
    review:invalidated
    session:locked
    session:state
    ```

    Every important event needs an ID, acknowledgment, authorization check, and idempotent handling. Socket.IO defaults to at-most-once delivery, so reconnecting clients must fetch authoritative state rather than assuming every approval event arrived. [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/)

    Keep Socket.IO as a live-session feature. A family phone with the page closed will not reliably receive a chime; background push notifications are a separate enhancement.

12. **Implement the Chrome and Android clients around trusted controls.**

    For Chrome:

    - Register Alt+B using the commands API.
    - Use `activeTab` and `scripting` for user-triggered activation.
    - Request optional site access for persistent orb placement.
    - Inject the bridge and a Shadow DOM overlay.
    - Put microphone controls, pairing confirmation, vault access, and sensitive review in the extension side panel.
    - Keep all executable extension code bundled locally.

    Chrome supports temporary page access through `activeTab`, allowing the extension to avoid demanding access to every website at installation. [Chrome injection guidance](https://developer.chrome.com/docs/extensions/get-started/tutorial/scripts-activetab)

    Keep active speech and family connections in the side panel. Do not depend on service-worker globals for approval or session state; workers can be terminated when idle. [Chrome service-worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)

    For Android:

    - Render speech controls and safety screens natively.
    - Load the portal in `react-native-webview`.
    - Inject the shared bridge after load.
    - Require a bridge-ready handshake before permitting assistance.
    - Validate message schemas, current navigation, and allowed message types.
    - Never expose vault keys or family credentials to page JavaScript.
    - Pause assistance when navigation changes.
    - Support external-browser handoff when a site rejects embedded browsing.

    Android’s early WebView injection is documented as unreliable, so the safety design must not depend on interception before every page script runs. [React Native WebView reference](https://github.com/react-native-webview/react-native-webview/blob/master/docs/Reference.md)

    Docker runs the web experience and backend. The extension is loaded separately, and Android is delivered as an APK with reproducible local build instructions.

13. **Keep the Identity Vault local and consent-based.**

    Store only reusable, confirmed information:

    ```ts
    interface VaultProfile {
      displayName: string;
      nameLatin?: string;
      nameNative?: string;
      mobile?: string;
      address?: string;
      consumerAccounts: Array<{
        provider: string;
        consumerNumber: string;
      }>;
      preferredLanguage: string;
    }
    ```

    Ask before saving details and show which saved values will be reused on the current origin.

    | Platform | Persistence |
    |---|---|
    | Android | Encrypted data blob; encryption key in platform-backed secure storage |
    | Extension | Encrypted local data; passphrase unlock or session-only mode |
    | Web demo | Encrypted IndexedDB data; passphrase unlock |

    Do not place vault data in a portal’s `localStorage`.

    The server should hold family-review details only for the active session, with short expiry and deletion after completion or abandonment. Disable raw transcript, audio, and form-value logging by default.

    Record audit metadata such as event type, request ID, policy result, timestamp, and snapshot hash. Exclude secrets and unnecessary personal values.

    Provide visible controls to clear saved details, revoke family pairing, and end the session.

14. **Apply the requested design with verified text contrast.**

    | Token | Use |
    |---|---|
    | Warm Ivory `#FFFBF5` | Surfaces and reading areas |
    | Deep Indigo `#132238` | Body text and primary labels |
    | Marigold `#D97706` | Listening orb and decorative state |
    | Trust Emerald `#0F766E` | Filled-field spotlight and confirmation |
    | Crimson `#DC2626` | Safety stripe, shield, and warning emphasis |

    Deep Indigo on Warm Ivory has approximately **15.5:1** contrast. The accent colors do not all meet AAA requirements for ordinary-sized text on Ivory.

    Keep body text Indigo on Ivory. Use accent colors for rings, icons, borders, and state indicators. A Crimson banner can use sufficiently large light text, with detailed warning copy on an Ivory panel.

    AAA enhanced text contrast requires 7:1 for ordinary text and 4.5:1 for large text. [W3C contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html)

    Implement:

    - At least 18px body captions, preferably 20–22px for primary instructions.
    - At least 56px touch targets.
    - Selected-language captions with an optional English line.
    - Keyboard and screen-reader access to every action.
    - Text and icons alongside color changes.
    - Reduced-motion support.
    - Adjustable speech speed, starting around 0.92.
    - Haptics where supported.
    - Persistent Stop, Repeat, and Family Help controls.

    Simplification must remain reversible and preserve security messages, errors, CAPTCHA, consent language, and navigation.

    Treat AAA as a target for BolSetu-owned UI. The overlay cannot establish conformance for an underlying third-party portal.

15. **Keep the backend small, authenticated, and observable.**

    | Endpoint | Purpose |
    |---|---|
    | `GET /api/health` | Application health independent of optional providers |
    | `GET /api/capabilities` | Available planner and speech capabilities |
    | `POST /api/sessions` | Create a role-bound assistance session |
    | `POST /api/scan` | Validate bounded page descriptors and policy result |
    | `POST /api/plan` | Explain or interpret an utterance |
    | `POST /api/speech/transcribe` | Optional Gnani transcription |
    | `POST /api/speech/synthesize` | Optional Gnani speech generation |
    | `POST /api/family/rooms` | Create pairing room |
    | `POST /api/family/join` | Request pairing |
    | `POST /api/family/accept` | Elder accepts participant |
    | `POST /api/reviews` | Create immutable review |
    | `POST /api/reviews/:id/decision` | Authorized approval or abort |
    | `GET /api/sessions/:id/state` | Recover authoritative state |
    | `POST /api/demo/utility/submit` | Generate simulated demo receipt |

    Bound request sizes, transcript lengths, audio durations, field counts, and option counts. Apply endpoint-specific rate limits and provider timeouts.

    Generate ephemeral session secrets automatically when none are configured, so startup never requires a secret. A server restart should invalidate outstanding sessions safely.

    Do not create a general endpoint that fetches arbitrary user-supplied URLs. Portal inspection happens in the client, avoiding an unnecessary server-side browsing and SSRF surface.

    Optional provider failures should appear in settings and capability status. They must not replace the main screen with an error.

16. **Build in this order, keeping a demonstrable product throughout.**

    | Window | Work | Exit condition |
    |---|---|---|
    | Hours 0–4 | Workspace, Docker, web shell, API health; Android build spike | Fresh checkout opens without keys; blank APK runs |
    | Hours 4–12 | Utility/scam portals, contracts, bridge, initial guard | Scan and controlled filling work |
    | Hours 12–22 | Rules planner, normalization, missing-field loop | Complete typed-transcript journey |
    | Hours 22–32 | Browser speech, TTS, captions, repair behavior | Live voice journey on the chosen demo browser |
    | Hours 32–42 | Pairing, family review, abort, expiry, reconnect | Two-device review works |
    | Hours 42–54 | Extension packaging and integration | Same engine works through Chrome |
    | Hours 54–64 | Android bridge, native speech, vault, haptics | Journey works on a physical Android phone |
    | Hours 64–72 | Language review, security cases, release packaging | Reproducible submission and rehearsed demo |

    Integrate Gemini and Gnani behind their adapters once the deterministic journey works. Spike vendor authentication and audio compatibility early so access problems are discovered immediately.

    If time becomes tight, retain the complete utility journey, Scam Shield, family approval, working Docker startup, and honest capability fallbacks. Defer background wake words, push notifications, and custom real-portal widgets.

17. **Test the behaviors that make the product trustworthy.**

    | Area | Required verification |
    |---|---|
    | Startup | Clean checkout, no `.env`, no keys, main screen opens |
    | Extraction | Mixed digits, leading zeros, corrections, uncertain names |
    | DOM | Native, React, and Angular input behavior |
    | Page changes | Stale plans rejected after navigation or relevant mutation |
    | Scam Guard | HTTP secret traps, lookalikes, urgency combinations, benign cases |
    | Prompt injection | Page instructions cannot produce privileged actions |
    | Family security | Code guessing, unauthorized roles, replay, expiry, abort |
    | Approval integrity | Editing any reviewed value invalidates approval |
    | Connectivity | Disconnect pauses review; reconnect reconciles state |
    | Speech failure | Denied microphone, unavailable recognition, provider timeout |
    | Privacy | No secrets in planner payloads, vault exports, or logs |
    | Accessibility | Keyboard, screen reader, zoom, contrast, reduced motion |

    Add end-to-end tests for the complete utility journey, invalid mobile repair, family approval, family abort, scam blocking, and missing-provider operation.

    Evaluate speech with a small consented collection of different accents, code-switching, household noise, and long pauses. Track field accuracy and successful repairs separately from transcript accuracy.

    Useful initial performance targets—not measured claims—are a local scan within 500ms for 60 controls, immediate local scam feedback after scan completion, family updates within one second on local Wi-Fi, and planner timeout within eight seconds.

18. **Finish with a repeatable demonstration and release checklist.**

    The strongest three-minute demonstration is:

    | Time | Demonstration |
    |---|---|
    | 0:00–0:25 | Open the cluttered utility portal and request a Hindi explanation |
    | 0:25–0:55 | Speak name and consumer number; watch emerald field highlights |
    | 0:55–1:20 | Give an invalid mobile number; demonstrate the repair question |
    | 1:20–1:45 | Complete the form and say “Bete ko bhejo” |
    | 1:45–2:15 | Family phone reviews and approves; elder completes the demo |
    | 2:15–2:45 | Open fake KYC page; shield blocks assistance and warns aloud |
    | 2:45–3:00 | Show the same engine in Chrome or Android |

    Before submission, verify that the public repository contains:

    - Working `docker-compose.yml`, Dockerfile, and `.env.example`.
    - A README beginning with the exact startup command and URL.
    - Clearly documented keyless and connected modes.
    - No real credentials or personal demonstration data.
    - Extension ZIP and load-unpacked instructions.
    - Android APK and reproducible build instructions.
    - Automated checks for startup, safety policy, and the core journey.
    - A compatibility table distinguishing tested behavior from limitations.
    - Commit history showing the original hackathon implementation.

    The resulting product demonstrates the essential promise of BolSetu: **natural speech becomes understandable, validated form assistance, while scam rules and explicit human review control what happens next.**
