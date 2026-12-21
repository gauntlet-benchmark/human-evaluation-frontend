import { useState, useEffect, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { fetchTestcase, uploadResult } from '../api';
import AppSpecificInstructions from './AppSpecificInstructions';
import {
  TOTAL_TESTCASES,
  TIMEOUT_LIMIT_MINUTES,
  TIMEOUT_WARNING_MINUTES,
  getDemoVideoId,
} from '../config';

const TIMEOUT_WARNING_MS = TIMEOUT_WARNING_MINUTES * 60 * 1000;
const TIMEOUT_LIMIT_MS = TIMEOUT_LIMIT_MINUTES * 60 * 1000;

function parseResultFormat(promptText) {
  if (!promptText) return null;
  const marker = 'RESULT FORMAT';
  const idx = promptText.indexOf(marker);
  if (idx === -1) return null;

  const after = promptText.slice(idx + marker.length);
  const braceStart = after.indexOf('{');
  if (braceStart === -1) return null;

  let depth = 0;
  let braceEnd = -1;
  for (let i = braceStart; i < after.length; i++) {
    if (after[i] === '{') depth++;
    else if (after[i] === '}') { depth--; if (depth === 0) { braceEnd = i; break; } }
  }
  if (braceEnd === -1) return null;

  try {
    const raw = after.slice(braceStart, braceEnd + 1).replace(/""/g, '"');
    const parsed = JSON.parse(raw);
    return Object.keys(parsed);
  } catch {
    // Try extracting keys via regex as fallback
    const block = after.slice(braceStart, braceEnd + 1);
    const keys = [];
    const re = /""?([a-zA-Z_][a-zA-Z0-9_]*)""?\s*:/g;
    let m;
    while ((m = re.exec(block)) !== null) keys.push(m[1]);
    return keys.length > 0 ? keys : null;
  }
}

function fieldKeyToLabel(key) {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function formatTime(ms) {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createGalleryHtml(screenshots, meta) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Evaluation: ${escapeHtml(meta.appName)} - Testcase ${meta.testcaseNumber}</title>
<style>
body{background:#1a1a2e;color:#e8e8f0;font-family:system-ui,sans-serif;margin:0;padding:24px}
h1{font-size:22px;margin-bottom:8px}
.meta{color:#9898b0;font-size:13px;margin-bottom:24px}
.prompt{background:#222240;padding:16px;border-radius:8px;margin-bottom:24px;white-space:pre-wrap;font-size:14px;line-height:1.6}
.grid{display:grid;gap:16px}
.shot{background:#13131f;border-radius:8px;overflow:hidden;border:1px solid #2a2a40}
.shot img{width:100%;display:block}
.shot-meta{padding:8px 12px;font-size:12px;color:#9898b0;display:flex;justify-content:space-between}
</style>
</head>
<body>
<h1>${escapeHtml(meta.appName)} - Testcase ${meta.testcaseNumber}</h1>
<div class="meta">Duration: ${meta.duration}s | Screenshots: ${screenshots.length}</div>
<div class="prompt">${escapeHtml(meta.prompt)}</div>
${meta.resultFormatJson ? `<div class="prompt"><strong>Result Format Answers:</strong><br/><pre>${escapeHtml(meta.resultFormatJson)}</pre></div>` : ''}
${meta.finishContent ? `<div class="prompt"><strong>Final State:</strong><br/>${escapeHtml(meta.finishContent)}</div>` : ''}
<div class="grid">
${screenshots.map((s, i) => `<div class="shot">
<img src="${s.dataUrl}" alt="Screenshot ${i + 1}"/>
<div class="shot-meta"><span>#${i + 1}</span><span>${escapeHtml(s.action || 'unknown')}</span><span>${s.elapsed}s</span></div>
</div>`).join('\n')}
</div>
</body>
</html>`;
}

export default function EvaluationScreen({ authCode, appName, appUrl, onAllDone }) {

  // ─── State ───
  const [testcaseNumber, setTestcaseNumber] = useState(1);
  const [status, setStatus] = useState('loading');
  // loading | capture-prompt | running | finishing | between | error
  const [prompt, setPrompt] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [screenshotCount, setScreenshotCount] = useState(0);
  const [showScreenshotIndicator, setShowScreenshotIndicator] = useState(false);
  const [error, setError] = useState('');
  const [recallMode, setRecallMode] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [resultFields, setResultFields] = useState(null); // array of key strings or null
  const [resultValues, setResultValues] = useState({});   // { key: value }

  // ─── Refs ───
  const streamRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const timerRef = useRef(null);
  const iframeRef = useRef(null);

  const startTimeRef = useRef(null);
  const screenshotsRef = useRef([]);
  const isPausedRef = useRef(false);
  const statusRef = useRef(status);
  const testcaseNumberRef = useRef(testcaseNumber);
  const promptRef = useRef(prompt);
  const handleFinishRef = useRef(null);
  const resultValuesRef = useRef({});

  // Keep refs in sync
  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { testcaseNumberRef.current = testcaseNumber; }, [testcaseNumber]);
  useEffect(() => { promptRef.current = prompt; }, [prompt]);
  useEffect(() => { resultValuesRef.current = resultValues; }, [resultValues]);

  // Parse RESULT FORMAT from prompt
  useEffect(() => {
    const fields = parseResultFormat(prompt);
    setResultFields(fields);
    if (fields) {
      const empty = {};
      fields.forEach(k => { empty[k] = ''; });
      setResultValues(empty);
    } else {
      setResultValues({});
    }
  }, [prompt]);

  // ─── Screenshot capture ───
  const takeScreenshot = useCallback((action = 'unknown') => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;

    // Capture at full resolution
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);

    // Downscale to 1080p for dataURL
    const targetSize = 1080;
    const scale = Math.min(targetSize / Math.min(video.videoWidth, video.videoHeight), 1);
    const scaledWidth = Math.round(video.videoWidth * scale);
    const scaledHeight = Math.round(video.videoHeight * scale);

    const scaledCanvas = document.createElement('canvas');
    scaledCanvas.width = scaledWidth;
    scaledCanvas.height = scaledHeight;
    const scaledCtx = scaledCanvas.getContext('2d');
    scaledCtx.imageSmoothingEnabled = true;
    scaledCtx.imageSmoothingQuality = 'high';
    scaledCtx.drawImage(canvas, 0, 0, scaledWidth, scaledHeight);

    const dataUrl = scaledCanvas.toDataURL('image/png');
    const elapsedSec = startTimeRef.current
      ? ((Date.now() - startTimeRef.current) / 1000).toFixed(1)
      : '0.0';

    screenshotsRef.current.push({ action, dataUrl, elapsed: elapsedSec, timestamp: new Date().toISOString() });
    setScreenshotCount(screenshotsRef.current.length);

    setShowScreenshotIndicator(true);
    setTimeout(() => {
      setShowScreenshotIndicator(false);
    }, 200);
  }, []);

  // ─── Listen for eval-harness-action ───
  useEffect(() => {
    function handleMessage(e) {
      if (status !== 'running' || isPausedRef.current) return;
      
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (data && data.type === 'eval-harness-action' && data.action) {
          takeScreenshot(data.action);
        }
      } catch (err) {
        // ignore parse errors
      }
    }

    if (status === 'running') {
      window.addEventListener('message', handleMessage);
      return () => window.removeEventListener('message', handleMessage);
    }
  }, [status, takeScreenshot]);

  // ─── Timer / capture controls ───
  const stopTimers = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
  }, []);

  const startRunning = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    if (appName === 'circuit' && iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ type: 'circuit-clear-scheme' }),
        '*'
      );
    }

    screenshotsRef.current = [];
    setScreenshotCount(0);
    setElapsed(0);
    isPausedRef.current = false;
    setIsPaused(false);
    startTimeRef.current = Date.now();

    timerRef.current = setInterval(() => {
      setElapsed(Date.now() - startTimeRef.current);
    }, 100);

    setStatus('running');
  }, [appName]);

  // ─── Finish & upload ───
  const handleFinish = useCallback(async () => {
    if (statusRef.current !== 'running') return;
    takeScreenshot('finish');
    stopTimers();
    setStatus('finishing');

    const num = testcaseNumberRef.current;
    const currentPrompt = promptRef.current;
    const duration = startTimeRef.current
      ? ((Date.now() - startTimeRef.current) / 1000).toFixed(1)
      : '0';

    const currentResultValues = resultValuesRef.current;
    const hasResultFormat = Object.keys(currentResultValues).length > 0;
    const resultFormatJson = hasResultFormat ? JSON.stringify(currentResultValues, null, 2) : '';

    let finishContent = '';
    try {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        const target = iframeRef.current.contentWindow;
        const responses = [];

        const done = await new Promise((resolve) => {
          let expected = 2;
          const timeout = setTimeout(() => {
            window.removeEventListener('message', handler);
            resolve(responses);
          }, 3000);

          function handler(e) {
            if (e.source !== target) return;
            try {
              const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
              responses.push(data);
              if (responses.length >= expected) {
                window.removeEventListener('message', handler);
                clearTimeout(timeout);
                resolve(responses);
              }
            } catch (err) {
              // ignore parse errors
            }
          }

          window.addEventListener('message', handler);
          if (appName === 'clone3d') {
            expected = 1;
            target.postMessage(JSON.stringify({ type: 'eval-harness-3d-finish' }), '*');
          } else if (appName === 'circuit') {
            expected = 1;
            target.postMessage(JSON.stringify({ type: 'eval-harness-request-export' }), '*');
          } else if (appName === 'graph') {
            expected = 1;
            target.postMessage(JSON.stringify({ type: 'eval-harness-request-export' }), '*');
          } else {
            target.postMessage(JSON.stringify({ type: 'eval-harness-request-localstorage', key: 'voidcut_operations_log' }), '*');
            target.postMessage(JSON.stringify({ type: 'eval-harness-request-export' }), '*');
          }
        });

        for (const msg of done) {
          const label = msg.type || 'unknown';
          const payload = msg.value ?? msg.payload ?? msg;
          const text = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
          finishContent += `--- ${label} ---\n${text}\n\n`;
        }
        if (done.length === 0) {
          finishContent += '(No response from iframe)\n\n';
        }
      }
    } catch (err) {
      console.warn('Could not fetch finish content:', err);
    }

    if (iframeRef.current) {
      if (appName === 'circuit') {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({ type: 'circuit-clear-scheme' }),
          '*'
        );
      } else if (appName === 'graph' || appName === 'clone3d') {
        const iframe = iframeRef.current;
        const clearUrl = new URL('/clear', appUrl).toString();
        const handleLoad = () => {
          iframe.removeEventListener('load', handleLoad);
          iframe.src = appUrl;
        };
        iframe.addEventListener('load', handleLoad);
        iframe.src = clearUrl;
      } else {
        const iframe = iframeRef.current;
        iframe.contentWindow.postMessage(
          JSON.stringify({ type: 'eval-harness-clear-localstorage' }),
          '*'
        );
        await new Promise((r) => setTimeout(r, 3000));
        iframe.src = appUrl;
      }
    }

    const screenshots = screenshotsRef.current;
    const html = createGalleryHtml(screenshots, {
      appName,
      testcaseNumber: num,
      prompt: currentPrompt,
      duration,
      finishContent,
      resultFormatJson,
    });
    const blob = new Blob([html], { type: 'text/html' });
    const file = new File([blob], `testcase_${num}_results.html`, { type: 'text/html' });

    try {
      await uploadResult(authCode, num, file);
      if (num >= TOTAL_TESTCASES) {
        stopStream();
        onAllDone();
      } else {
        setStatus('between');
      }
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
      setStatus('error');
    }
  }, [takeScreenshot, stopTimers, stopStream, authCode, appName, appUrl, onAllDone]);

  // Keep handleFinishRef current for the stream-ended listener
  useEffect(() => { handleFinishRef.current = handleFinish; }, [handleFinish]);

  // ─── Load testcase ───
  useEffect(() => {
    if (status !== 'loading') return;
    let cancelled = false;

    async function tryLoad(num) {
      while (num <= TOTAL_TESTCASES) {
        try {
          const data = await fetchTestcase(authCode, num);
          if (cancelled) return;
          setTestcaseNumber(num);
          setPrompt(data.prompt);
          if (streamRef.current) {
            startRunning();
          } else {
            setStatus('capture-prompt');
          }
          return;
        } catch (err) {
          if (cancelled) return;
          if (err.message && err.message.includes('already started')) {
            num++;
            continue;
          }
          setError(err.message);
          setStatus('error');
          return;
        }
      }
      if (!cancelled) {
        stopStream();
        onAllDone();
      }
    }

    tryLoad(testcaseNumber);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // ─── Request screen capture ───
  useEffect(() => {
    if (status !== 'capture-prompt') return;

    async function requestCapture() {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            cursor: 'never',
            width: { ideal: 3840 },
            height: { ideal: 2160 },
          },
          audio: false,
        });
        streamRef.current = stream;

        const video = document.createElement('video');
        video.srcObject = stream;
        video.muted = true;
        await video.play();
        videoRef.current = video;

        canvasRef.current = document.createElement('canvas');

        stream.getVideoTracks()[0].addEventListener('ended', () => {
          streamRef.current = null;
          if (videoRef.current) { videoRef.current.srcObject = null; videoRef.current = null; }
          if (statusRef.current === 'running') {
            handleFinishRef.current?.();
          }
        });

        startRunning();
      } catch (err) {
        setError('Screen capture was denied. Please allow screen sharing to continue.');
        setStatus('error');
      }
    }

    requestCapture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // ─── Auto-finish on timeout ───
  useEffect(() => {
    if (elapsed >= TIMEOUT_LIMIT_MS && statusRef.current === 'running') {
      handleFinishRef.current?.();
    }
  }, [elapsed]);

  // ─── Recall ───
  const handleRecall = useCallback((mode) => {
    setRecallMode(mode);
    setIsPaused(true);
    isPausedRef.current = true;
  }, []);

  const handleCloseRecall = useCallback(() => {
    setRecallMode(null);
    setIsPaused(false);
    isPausedRef.current = false;
  }, []);

  // ─── Next testcase ───
  const handleNext = useCallback(() => {
    setTestcaseNumber(prev => prev + 1);
    setElapsed(0);
    setError('');
    setRecallMode(null);
    setStatus('loading');
  }, []);

  // ─── Retry after error ───
  const handleRetry = useCallback(() => {
    setError('');
    if (streamRef.current) {
      setStatus('loading');
    } else {
      setStatus('capture-prompt');
    }
  }, []);

  // ─── Cleanup on unmount ───
  useEffect(() => {
    return () => { stopTimers(); stopStream(); };
  }, [stopTimers, stopStream]);

  // ─── Derived values ───
  const isWarning = elapsed >= TIMEOUT_WARNING_MS;
  const isTimeout = elapsed >= TIMEOUT_LIMIT_MS;
  const timerClass = `eval-timer${isTimeout ? ' timeout' : isWarning ? ' warning' : ''}`;

  const videoId = getDemoVideoId(appName);

  return (
    <div className="eval-layout">
      {/* ─── Header ─── */}
      <div className="eval-header">
        <div className="eval-header-left">
          <span className={timerClass}>{formatTime(elapsed)}</span>
          <span className="eval-meta">Testcase {testcaseNumber} / {TOTAL_TESTCASES} {showScreenshotIndicator ? '📸' : ''}</span>
          {status === 'running' && (
            <>
              <span className="eval-meta">|</span>
              {isPaused ? (
                <span className="capture-indicator paused">
                  <span className="capture-dot" /> Capture paused
                </span>
              ) : (
                <span className="capture-indicator active">
                  <span className="capture-dot recording" /> Recording ({screenshotCount})
                </span>
              )}
            </>
          )}
        </div>
        <div className="eval-header-right">
          <span className="eval-meta">{appName}</span>
        </div>
      </div>

      {/* ─── Iframe ─── */}
      <div className="eval-iframe-container">
        <iframe ref={iframeRef} src={appUrl} title="eval-target" />

        {/* Loading overlay */}
        {(status === 'loading' || status === 'capture-prompt') && (
          <div className="eval-overlay">
            <div className="eval-overlay-card">
              <div className="spinner" />
              <h2>{status === 'loading' ? 'Loading testcase...' : 'Waiting for screen capture...'}</h2>
              <p>
                {status === 'capture-prompt'
                  ? 'Please allow screen sharing when prompted by your browser.'
                  : 'Fetching the next testcase from the server.'}
              </p>
            </div>
          </div>
        )}

        {/* Uploading overlay */}
        {status === 'finishing' && (
          <div className="eval-overlay">
            <div className="eval-overlay-card">
              <div className="spinner" />
              <h2>Uploading results...</h2>
              <p>Please wait while your evaluation data is being uploaded.</p>
            </div>
          </div>
        )}

        {/* Between testcases overlay */}
        {status === 'between' && (
          <div className="eval-overlay">
            <div className="eval-overlay-card">
              <h2>Testcase {testcaseNumber} Complete!</h2>
              <p>Ready for the next testcase.</p>
              <button className="btn btn-primary" onClick={handleNext}>
                Start Testcase {testcaseNumber + 1}
              </button>
            </div>
          </div>
        )}

        {/* Error overlay */}
        {status === 'error' && (
          <div className="eval-overlay">
            <div className="eval-overlay-card">
              <h2>Error</h2>
              <p className="error-text" style={{ marginBottom: 24 }}>{error}</p>
              <button className="btn btn-primary" onClick={handleRetry}>
                Retry
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── Sidebar ─── */}
      <div className="eval-sidebar">
        <div className="sidebar-header">
          <h2>Task Prompt</h2>
        </div>
        <div className="sidebar-prompt">
          {prompt ? <ReactMarkdown>{prompt}</ReactMarkdown> : 'Loading...'}
        </div>
        {resultFields && resultFields.length > 0 && (
          <div className="sidebar-result-fields">
            <div className="sidebar-result-fields-header">Result Fields</div>
            {resultFields.map(key => (
              <label key={key} className="result-field-label">
                <span>{fieldKeyToLabel(key)}</span>
                <input
                  className="input result-field-input"
                  type="text"
                  value={resultValues[key] || ''}
                  onChange={e => setResultValues(prev => ({ ...prev, [key]: e.target.value }))}
                  disabled={status !== 'running'}
                />
              </label>
            ))}
          </div>
        )}
        <div className="sidebar-actions">
          <button
            className="btn-recall"
            onClick={() => handleRecall('instructions')}
            disabled={status !== 'running'}
          >
            Recall Instructions
          </button>
          <button
            className="btn-recall"
            onClick={() => handleRecall('video')}
            disabled={status !== 'running'}
          >
            Recall Demo Video
          </button>
          {status === 'running' && resultFields && resultFields.length > 0 &&
            !Object.values(resultValues).some(v => v.trim() !== '') && (
            <p className="finish-hint">Fill in at least one answer field before finishing.</p>
          )}
          <button
            className="btn-finish"
            onClick={() => handleFinishRef.current?.()}
            disabled={status !== 'running' || (resultFields && resultFields.length > 0 && !Object.values(resultValues).some(v => v.trim() !== ''))}
          >
            Finish
          </button>
        </div>
      </div>

      {/* ─── Recall Modal ─── */}
      {recallMode && (
        <div className="recall-overlay" onClick={handleCloseRecall}>
          <div className="recall-modal" onClick={e => e.stopPropagation()}>
            <div className="recall-tabs">
              <button
                className={`recall-tab${recallMode === 'instructions' ? ' active' : ''}`}
                onClick={() => setRecallMode('instructions')}
              >
                Instructions
              </button>
              <button
                className={`recall-tab${recallMode === 'video' ? ' active' : ''}`}
                onClick={() => setRecallMode('video')}
              >
                Demo Video
              </button>
            </div>

            {recallMode === 'instructions' && (
              <div className="instructions-content">
                <h2>Evaluation Instructions</h2>
                <p>
                  You are evaluating the <strong>{appName}</strong> application.
                  Complete each test case by following the task prompt in the sidebar.
                  When you are done, fill in the answer field(s) as requested by the task and click <strong>Finish</strong>.
                </p>
                <h3>Reminders:</h3>
                <ul>
                  <li>Most test cases should take <strong>3–5 minutes</strong>, but each has a <strong>{TIMEOUT_LIMIT_MINUTES}-minute time limit</strong></li>
                  <li>We only capture screenshots of actions you perform inside the tested application — nothing else on your screen is recorded</li>
                  <li>The timer continues while this modal is open</li>
                  <li>Screenshot recording is paused until you close this modal</li>
                </ul>
                <AppSpecificInstructions appName={appName} />
              </div>
            )}

            {recallMode === 'video' && (videoId ? (
              <div className="video-container">
                <iframe
                  src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
                  title="Demo Video"
                  allow="autoplay; encrypted-media"
                  allowFullScreen
                />
              </div>
            ) : (
              <p className="video-unavailable">No demo video is available for this application.</p>
            ))}

            <div className="recall-close">
              <button className="btn btn-primary" onClick={handleCloseRecall}>
                Close &amp; Resume Recording
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
