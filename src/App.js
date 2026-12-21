import { useState, useCallback } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import InstructionsModal from './components/InstructionsModal';
import EvaluationScreen from './components/EvaluationScreen';
import ThankYouScreen from './components/ThankYouScreen';
import './App.css';

export default function App() {
  const [phase, setPhase] = useState('welcome');
  const [authCode, setAuthCode] = useState('');
  const [appName, setAppName] = useState('');
  const [appUrl, setAppUrl] = useState('');

  const handleAuthSuccess = useCallback((code, name, url) => {
    setAuthCode(code);
    setAppName(name);
    setAppUrl(url);
    setPhase('intro');
  }, []);

  const handleIntroDone = useCallback(() => {
    setPhase('evaluating');
  }, []);

  const handleAllDone = useCallback(() => {
    setPhase('done');
  }, []);

  switch (phase) {
    case 'welcome':
      return <WelcomeScreen onSuccess={handleAuthSuccess} />;
    case 'intro':
      return <InstructionsModal appName={appName} onDone={handleIntroDone} />;
    case 'evaluating':
      return (
        <EvaluationScreen
          authCode={authCode}
          appName={appName}
          appUrl={appUrl}
          onAllDone={handleAllDone}
        />
      );
    case 'done':
      return <ThankYouScreen appName={appName} />;
    default:
      return null;
  }
}
