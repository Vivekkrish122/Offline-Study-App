import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store/appStore';

export const FocusPage: React.FC = () => {
  const {
    state,
    activeSession,
    startSession,
    completeSession,
    giveUpSession
  } = useAppStore();

  const [selectedDuration, setSelectedDuration] = useState<number>(25);
  const [timeLeft, setTimeLeft] = useState<number>(0);

  // Sync countdown timer with activeSession
  useEffect(() => {
    if (!activeSession) {
      setTimeLeft(0);
      return;
    }

    const totalSeconds = activeSession.duration * 60;
    const elapsedSeconds = Math.floor((Date.now() - activeSession.startTime) / 1000);
    const initialTimeLeft = Math.max(0, totalSeconds - elapsedSeconds);
    setTimeLeft(initialTimeLeft);

    const interval = setInterval(() => {
      const currentElapsed = Math.floor((Date.now() - activeSession.startTime) / 1000);
      const remaining = Math.max(0, totalSeconds - currentElapsed);
      setTimeLeft(remaining);

      // Auto-complete when timer hits zero
      if (remaining === 0) {
        clearInterval(interval);
        completeSession();
        alert('🎉 Focus session completed successfully!');
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSession]);

  // Tab switch detection (app_switch)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && activeSession) {
        giveUpSession('app_switch');
        alert('⚠️ Session failed: App switch detected!');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeSession, giveUpSession]);

  // Format seconds to MM:SS
  const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleStart = () => {
    startSession(selectedDuration);
  };

  const sessionList = Object.values(state.sessions).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return (
    <div className="grid">
      {/* Timer & Session Control */}
      <div className="card">
        <h2>Focus Timer</h2>

        {activeSession ? (
          <div style={{ textAlign: 'center', margin: '2rem 0' }}>
            <div style={{ fontSize: '4rem', fontWeight: 'bold', fontFamily: 'monospace', color: '#2b6cb0' }}>
              {formatTime(timeLeft)}
            </div>
            <p style={{ color: '#718096' }}>Stay focused! Switching tabs/minimizing will fail the session.</p>
            
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1.5rem' }}>
              <button onClick={completeSession} style={{ backgroundColor: '#48bb78' }}>
                Complete Session
              </button>
              <button className="secondary" onClick={() => giveUpSession('give_up')}>
                Give Up
              </button>
              <button className="danger" onClick={() => giveUpSession('app_switch')}>
                Simulate App Switch
              </button>
            </div>
          </div>
        ) : (
          <div style={{ margin: '2rem 0' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 'bold' }}>
              Select Session Duration:
            </label>
            <select
              value={selectedDuration}
              onChange={(e) => setSelectedDuration(Number(e.target.value))}
              style={{ width: '100%', padding: '0.5rem', fontSize: '1rem', marginBottom: '1.5rem', border: '1px solid #cbd5e0', borderRadius: '4px' }}
            >
              <option value={0.1}>6 Seconds (Testing)</option>
              <option value={1}>1 Minute</option>
              <option value={5}>5 Minutes</option>
              <option value={10}>10 Minutes</option>
              <option value={25}>25 Minutes (Standard)</option>
            </select>
            <button onClick={handleStart} style={{ width: '100%' }}>
              Start Focus Session
            </button>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '1.5rem', marginTop: '1rem' }}>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#d69e2e' }}>🪙 {state.coins}</div>
            <div style={{ fontSize: '0.8rem', color: '#718096' }}>Coins</div>
          </div>
          <div style={{ textAlign: 'center', flex: 1, borderLeft: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#e53e3e' }}>🔥 {state.streak}</div>
            <div style={{ fontSize: '0.8rem', color: '#718096' }}>Streak</div>
          </div>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#3182ce' }}>⏱️ {state.focusMinutes}</div>
            <div style={{ fontSize: '0.8rem', color: '#718096' }}>Focus Mins</div>
          </div>
        </div>
      </div>

      {/* Session History */}
      <div className="card">
        <h2>Session History</h2>
        {sessionList.length === 0 ? (
          <p style={{ color: '#a0aec0', fontStyle: 'italic' }}>No focus sessions recorded yet.</p>
        ) : (
          <div style={{ maxHeight: '350px', overflowY: 'auto' }}>
            <table style={{ fontSize: '0.9rem' }}>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {sessionList.map(session => (
                  <tr key={session.id}>
                    <td>{new Date(session.timestamp).toLocaleTimeString()}</td>
                    <td>{session.duration} min</td>
                    <td>
                      <span className={`status-badge ${session.status === 'completed' ? 'status-DONE' : 'status-NOT_STARTED'}`}>
                        {session.status.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      {session.status === 'failed' && (
                        <span style={{ color: '#e53e3e', fontSize: '0.8rem' }}>
                          Reason: {session.reason === 'app_switch' ? 'App Switch' : 'Gave Up'}
                        </span>
                      )}
                      {session.status === 'completed' && (
                        <span style={{ color: '#48bb78', fontSize: '0.8rem' }}>+50 Coins, +1 Streak</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
