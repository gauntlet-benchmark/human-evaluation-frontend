# GauntletBench Human Evaluation Harness (Frontend)

Web application used to collect the human baseline for **GauntletBench**, the benchmark introduced in
*"Running the Gauntlet: Hard Agentic Tasks"* (ICLR 2027).

The harness puts a participant in front of the same web application an agent controls and adds only an
instrumentation layer around it: it delivers the task prompt, takes a screenshot on every action the
participant performs inside the application, collects the answer, and uploads the resulting trajectory.
Human trajectories are then scored by the same pipeline as agent trajectories.

This repository is the browser frontend. It needs two other pieces to do anything useful:

| Piece | What it does | Where |
| --- | --- | --- |
| Backend | Validates auth codes, serves task prompts, stores uploaded results in S3 | [gauntlet-benchmark/human-evaluation-backend](https://github.com/gauntlet-benchmark/human-evaluation-backend) |
| Target application | The web app under test, embedded in an iframe and instrumented to talk to the harness | Any app that implements the [integration protocol](#integrating-a-target-application) |

Related GauntletBench resources: [project homepage](https://gauntlet-landing-page.vercel.app/),
[agent evaluation harness](https://github.com/gauntlet-benchmark/evaluation-harness),
[tasks and ground truth](https://github.com/gauntlet-benchmark/tasks).

## How a session works

1. **Authentication.** The participant enters an auth code. The backend maps the code to one application
   (its name and URL).
2. **Briefing.** The participant reads the instructions and opens the demo video for that application. The
   *Start Evaluation* button stays disabled until the *Demo Video* tab has been opened.
3. **Screen sharing.** The browser asks the participant to share a window. This happens once per session.
4. **Test cases.** For each test case the participant sees the application in the centre, a header with the
   timer, the test case index and the recording status, and a sidebar with the task prompt and the answer
   fields. They work in the application, fill in the answer fields, and click **Finish**.
5. **Upload.** On *Finish* the harness collects the final application state, uploads the trajectory, resets
   the application, and offers the next test case. After the last one it shows a thank-you screen.

Rules the harness enforces:

- **Time limit.** Each test case has a 40-minute limit. The timer turns amber at 35 minutes and the test
  case is finished automatically at 40.
- **No retries.** Once *Finish* is clicked, the answer is final. The backend serves each test case once per
  auth code.
- **Recall.** *Recall Instructions* and *Recall Demo Video* are available during a test case. Screenshot
  capture is paused while either is open. The timer keeps running.

## Requirements

- Node.js and npm. The project uses Create React App (`react-scripts` 5.0.1) and was last verified with
  Node.js 24 and npm 11.
- A running [backend](https://github.com/gauntlet-benchmark/human-evaluation-backend).
- For participants: a desktop browser that supports
  [`getDisplayMedia`](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia)
  (screen capture). The page must be served from `localhost` or over HTTPS, because browsers only expose
  screen capture in secure contexts.

## Quick start

Start the backend first. Following its README, `uvicorn app.main:app --reload` serves it on
`http://localhost:8000`, with an `AUTH_CODE_MAP` such as `ABC12345:example:https://example.com/`.

Then start the frontend:

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) and enter an auth code from the backend's
`AUTH_CODE_MAP`.

In development the frontend calls the same-origin path `/api`, and the dev server forwards those requests
to `http://localhost:8000` ([src/setupProxy.js](src/setupProxy.js)). The browser therefore never makes a
cross-origin request and no CORS setup is needed. If your backend runs elsewhere:

```bash
PROXY_TARGET=https://your-backend.example.com npm start
```

## Configuration

Settings are environment variables, read when `npm start` or `npm run build` starts. Put them in a `.env`
file (git-ignored, see [.env.example](.env.example)) or pass them on the command line.

| Variable | Default | Purpose |
| --- | --- | --- |
| `REACT_APP_API_URL` | `/api` | Base URL of the backend. Set it to call the backend directly. |
| `PROXY_TARGET` | `http://localhost:8000` | Development only. Where `npm start` forwards `/api/*`. |
| `REACT_APP_TOTAL_TESTCASES` | `27` | Number of test cases in one session, that is per auth code. The default is the number of GauntletBench tasks per application. |

`REACT_APP_*` values are compiled into the JavaScript bundle and are visible to every participant. Do not
put secrets in them.

The backend has to be able to serve that many test cases:

- The task file for the application needs at least `REACT_APP_TOTAL_TESTCASES` entries.
- The backend only accepts test case numbers up to a fixed bound. At the time of writing the published
  backend accepts 1 to 20 (the range check in `get_testcase` in its `app/main.py`), so a 27-task session
  stops at test case 21 with *Number must be between 1 and 20*. Raise that bound in the backend, or set
  `REACT_APP_TOTAL_TESTCASES` to 20 or less and split the tasks across several auth codes.

The remaining settings live in [src/config.js](src/config.js):

- `TIMEOUT_LIMIT_MINUTES` (40) and `TIMEOUT_WARNING_MINUTES` (35). The backend enforces the same 40-minute
  limit on upload, so change both sides together.
- `DEMO_VIDEOS`, a map from application name to YouTube video ID. An application without an entry has no
  demo video, and its *Start Evaluation* button is not gated.

## Deployment

```bash
REACT_APP_API_URL=https://your-backend.example.com npm run build
```

This produces a static site in `build/` that any static host can serve. Things to get right:

- **Backend URL.** A production build has no dev proxy. Set `REACT_APP_API_URL` at build time, or configure
  your host to rewrite `/api/*` to the backend.
- **CORS.** When the frontend calls the backend directly, the backend must allow the frontend's origin. See
  `CORS_ALLOWED_ORIGINS` and `CORS_ALLOW_ORIGIN_REGEX` in the backend README.
- **HTTPS.** Screen capture requires it. The target applications must then be served over HTTPS as well,
  otherwise the browser blocks the iframe as mixed content.
- **Framing.** The target application must allow being embedded in an iframe on the harness origin (no
  blocking `X-Frame-Options` or `Content-Security-Policy: frame-ancestors`).

## Backend API

The frontend uses four endpoints ([src/api.js](src/api.js)). Errors are expected as JSON
`{"detail": "<message>"}`, and the message is shown to the participant.

| Request | Response | Used for |
| --- | --- | --- |
| `GET /app-name?auth_code=…` | `{"app_name": "circuit"}` | Authentication, and selecting instructions and demo video |
| `GET /app-url?auth_code=…` | `{"app_url": "https://…"}` | URL loaded in the iframe |
| `GET /testcase?auth_code=…&number=N` | `{"prompt": "…", …}` | Fetching and starting test case `N` (1-based) |
| `POST /upload` (multipart: `file`, `auth_code`, `number`) | `{"status": "ok", …}` | Uploading the result of test case `N` |

Two behaviours the frontend depends on:

- **Resuming.** If `/testcase` fails with a message that contains `already started`, the frontend skips to
  the next number. This is how a participant who reloads the page continues a session: they enter the code
  again and the harness moves past the test cases that were already served. The test case that was open
  during the reload is lost, since it cannot be served again.
- **One active test case.** The backend refuses to serve a new test case while another one is in progress
  for the same auth code. After a reload mid-task, the participant sees that error until the abandoned test
  case passes its 40-minute limit.

## Task prompts and answer fields

Prompts are rendered as Markdown. If a prompt contains the marker `RESULT FORMAT` followed by a JSON
object, the harness creates one text input per key of that object. For example, this prompt ending

````markdown
# RESULT FORMAT
```json
{"output_voltage": <number>, "led_state": "<on|off>"}
```
````

produces the fields *Output Voltage* and *Led State*. Only the keys matter, so the object does not have to
be valid JSON. When a prompt has answer fields, *Finish* stays disabled until at least one of them is
filled in. A prompt without the marker has no fields, and *Finish* is always available.

## What is recorded and uploaded

- **Screenshots.** The harness takes a screenshot each time the target application reports a user action,
  plus one when the test case finishes. Frames come from the shared window, which the harness asks the
  browser to capture without the mouse cursor, and are downscaled so that the shorter side is at most
  1080 px.
- **Answers.** The values of the answer fields, as a JSON object.
- **Final state.** Whatever the application returns when the harness asks for its final state, for example
  an exported project or an operations log.

For each test case these are packed into a single self-contained HTML file,
`testcase_<N>_results.html`, with the screenshots embedded as PNG data URLs, each labelled with its action
and the seconds elapsed since the start of the test case. The file also contains the prompt and the
duration. The backend stores it under `<app_name>/<N>/<auth_code>/` in the S3 bucket.

> **Privacy.** The harness records the window the participant chooses to share. It cannot verify that this
> is the evaluation tab. Tell participants to share only that tab or window, and obtain their consent for
> recording before the session.

## Integrating a target application

The harness and the application communicate through
[`window.postMessage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage). Messages are
objects with a `type` field, sent either as objects or as JSON strings.

**Application to harness**

| Message | Meaning |
| --- | --- |
| `{"type": "eval-harness-action", "action": "<label>"}` | The participant did something. The harness takes a screenshot and stores it with this label. The GauntletBench applications report `left_click`, `right_click`, `scroll`, `hover`, `type` and `key_<Key>`. |
| `{"type": "eval-harness-export", "payload": …}` | Reply to `eval-harness-request-export` or `eval-harness-3d-finish`. |
| `{"type": "eval-harness-localstorage", "value": …}` | Reply to `eval-harness-request-localstorage`. |

Without `eval-harness-action` messages the upload contains only the final screenshot, so this is the one
message every application has to send.

**Harness to application**

| Message | Sent when |
| --- | --- |
| `{"type": "eval-harness-request-export"}` | On *Finish*, to ask for the final state. |
| `{"type": "eval-harness-request-localstorage", "key": "<key>"}` | On *Finish*, to ask for the value of a `localStorage` key. |
| `{"type": "eval-harness-3d-finish"}` | On *Finish*, for the 3D Modeller. |
| `{"type": "eval-harness-clear-localstorage"}` | After *Finish*, to wipe state before the next test case. |
| `{"type": "circuit-clear-scheme"}` | Before and after each test case, for the Circuit Designer. |

On *Finish* the harness waits up to 3 seconds for the replies. Any message that arrives from the iframe in
that window is recorded as a reply, under its `type`, using its `value`, then its `payload`, then the whole
message as the content. If nothing arrives, the upload notes `(No response from iframe)` and proceeds.

The finish and reset sequence is selected by application name in
[src/components/EvaluationScreen.js](src/components/EvaluationScreen.js):

| `app_name` | Application in the paper | Final state request | Replies awaited | Reset before the next test case |
| --- | --- | --- | --- | --- |
| `circuit` | Circuit Designer | `eval-harness-request-export` | 1 | `circuit-clear-scheme` |
| `graph` | Workflow Builder | `eval-harness-request-export` | 1 | Load `/clear` on the application origin, then the application URL |
| `clone3d` | 3D Modeller | `eval-harness-3d-finish` | 1 | Load `/clear` on the application origin, then the application URL |
| `voidcut` | Video Editor | `eval-harness-request-localstorage` (key `voidcut_operations_log`) and `eval-harness-request-export` | 2 | `eval-harness-clear-localstorage`, wait 3 seconds, reload the application URL |
| `flightradar` | Flight Analyser | Same as `voidcut` | 2 | Same as `voidcut` |
| anything else | | Same as `voidcut` | 2 | Same as `voidcut` |

The interface text shown to participants uses the names of the underlying applications (CircuitJS, Flight
Radar, Voidcut, SuperSplat Editor, Agent Graph Studio).

### Adding an application

1. **Backend.** Add an `AUTH_CODE:APP_NAME:APP_URL` entry to `AUTH_CODE_MAP` and a `tasks/<APP_NAME>.yaml`
   task file.
2. **Application.** Post `eval-harness-action` messages to `window.parent` on user actions, and answer
   `eval-harness-request-export`. With no other changes the application gets the default sequence from the
   last row of the table above, so it should also handle `eval-harness-clear-localstorage`, or simply start
   clean when its URL is reloaded.
3. **Frontend, optional.** Add written instructions in
   [src/components/AppSpecificInstructions.js](src/components/AppSpecificInstructions.js), a demo video in
   `DEMO_VIDEOS` in [src/config.js](src/config.js), and a dedicated finish or reset sequence in
   [src/components/EvaluationScreen.js](src/components/EvaluationScreen.js).

## Known limitations

- **Timed-out test cases are not stored.** The frontend finishes a test case automatically at 40 minutes,
  but its timer starts slightly after the backend's, and the backend rejects uploads that arrive after 40
  minutes. The upload of a timed-out test case therefore fails with *Testcase time limit exceeded*, and
  *Retry* moves on to the next test case.
- **Session state is kept in memory only.** Reloading the page returns to the auth code screen. See
  [Resuming](#backend-api) for what happens next.
- **Auth codes travel in the URL query string** of the `GET` requests, so they can appear in server and
  proxy logs. Treat them as single-session access codes, not as credentials.
- **Messages are not origin-checked.** The harness posts to the iframe with target origin `*` and, while a
  test case is running, accepts `eval-harness-action` messages from any window. Only embed applications
  you trust.
- **No automated tests.**

## Project structure

```text
public/                              Static assets and the HTML template
src/
  config.js                          Backend URL, session length, time limits, demo videos
  api.js                             Backend client
  setupProxy.js                      Dev-server proxy for /api
  App.js                             Phase switch: welcome, briefing, evaluation, thank-you
  components/
    WelcomeScreen.js                 Auth code entry
    InstructionsModal.js             Briefing with instructions and demo video
    AppSpecificInstructions.js       Written instructions for each application
    EvaluationScreen.js              Task workspace: capture, timer, answers, finish, upload
    ThankYouScreen.js                End of session
```

## Citation

If you use this harness, please cite the GauntletBench paper:

```bibtex
@inproceedings{vysotskyi2027gauntlet,
  title     = {Running the Gauntlet: Hard Agentic Tasks},
  author    = {Vysotskyi, Mykola and Lin, Runqi and Biziel, Grzegorz and Zakrzewski, Michal and
               Montagna, Sebastian and Rynczak, Damian and Padarha, Shreyansh and Alhamoud, Kumail and
               Fu, Zihao and Lugoloobi, William and Rawal, Kai and Yershova, Hanna and Rumezhak, Taras and
               Li, Guohao and Barez, Fazl and Wu, Baoyuan and Drohomirecki, Arkadiusz and Russell, Chris and
               Summerfield, Christopher and Mahdi, Adam and Karpiv, Volodymyr and Torr, Philip and Bibi, Adel},
  booktitle = {International Conference on Learning Representations (ICLR)},
  year      = {2027}
}
```

## License

Released under the [Apache License 2.0](LICENSE).
