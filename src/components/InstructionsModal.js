import { useEffect, useRef, useState } from 'react';
import AppSpecificInstructions from './AppSpecificInstructions';
import { TOTAL_TESTCASES, TIMEOUT_LIMIT_MINUTES, getDemoVideoId } from '../config';

export default function InstructionsModal({ appName, onDone }) {
  const videoId = getDemoVideoId(appName);

  const [tab, setTab] = useState('instructions');
  // Starting is gated on opening the Demo Video tab, unless there is no video.
  const [visitedVideo, setVisitedVideo] = useState(!videoId);
  const containerRef = useRef(null);
  const playerRef = useRef(null);

  // Create / destroy YouTube player when switching to/from the video tab
  useEffect(() => {
    if (tab !== 'video' || !videoId) return;

    let destroyed = false;

    function createPlayer() {
      if (destroyed || !containerRef.current) return;
      const el = document.createElement('div');
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(el);

      playerRef.current = new window.YT.Player(el, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, controls: 1, modestbranding: 1, rel: 0 },
      });
    }

    if (window.YT && window.YT.Player) {
      createPlayer();
    } else {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prev) prev();
        createPlayer();
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
      }
    }

    return () => {
      destroyed = true;
      if (playerRef.current && playerRef.current.destroy) {
        try { playerRef.current.destroy(); } catch (_) {}
        playerRef.current = null;
      }
    };
  }, [tab, videoId]);

  return (
    <div className="screen instructions-screen">
      <div className="intro-card">
        <h1>Before You Start</h1>
        <p className="subtitle">
          Review the instructions and demo video, then start when you're ready.
        </p>

        <div className="intro-tabs">
          <button
            className={`intro-tab${tab === 'instructions' ? ' active' : ''}`}
            onClick={() => setTab('instructions')}
          >
            Instructions
          </button>
          <button
            className={`intro-tab${tab === 'video' ? ' active' : ''}`}
            onClick={() => { setTab('video'); setVisitedVideo(true); }}
          >
            Demo Video
          </button>
        </div>

        {tab === 'instructions' && (
          <div className="instructions-content">
            <h2>Welcome to the {appName} evaluation</h2>
            <p>
              You will be presented with <strong>{TOTAL_TESTCASES} test cases</strong>. For each test case you will:
            </p>
            <ol>
              <li>Read the task prompt carefully</li>
              <li>Complete the task in the application</li>
              <li>Fill in the answer field(s) as requested by the task, then click <strong>Finish</strong></li>
            </ol>
            <h3>Important notes:</h3>
            <ul>
              <li>Most test cases should take <strong>3–5 minutes</strong>, but each has a <strong>{TIMEOUT_LIMIT_MINUTES}-minute time limit</strong></li>
              <li>When prompted by your browser, you must <strong>grant screen sharing access</strong> and select the correct window to share. We only capture screenshots of actions you perform inside the tested application — nothing else on your screen is recorded</li>
              <li>You can review these instructions and the demo video at any time using the buttons in the sidebar, but the timer will not pause</li>
              <li>Screenshot recording will pause while you review instructions or the demo video</li>
            </ul>
            <AppSpecificInstructions appName={appName} />
          </div>
        )}

        {tab === 'video' && (videoId ? (
          <div className="video-container" ref={containerRef} />
        ) : (
          <p className="video-unavailable">No demo video is available for this application.</p>
        ))}

        <div className="intro-actions">
          {!visitedVideo && (
            <p className="video-hint">Please review the Demo Video tab before starting.</p>
          )}
          <button className="btn btn-primary" onClick={onDone} disabled={!visitedVideo}>
            Start Evaluation
          </button>
        </div>
      </div>
    </div>
  );
}
