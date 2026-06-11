import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import { performSync, fetchServerState } from '../services/syncService';

export const DevPanel: React.FC = () => {
  const {
    deviceId,
    isOnline,
    state: localState,
    pendingOperations,
    toggleOnline,
    clearPendingOps,
    applyServerState
  } = useAppStore();

  const [serverState, setServerState] = useState<any>(null);
  const [syncLogs, setSyncLogs] = useState<string[]>([]);
  const [syncing, setSyncing] = useState<boolean>(false);

  // Auto-fetch server state on mount
  useEffect(() => {
    handleFetchServer();
  }, [isOnline]);

  const addLog = (msg: string) => {
    setSyncLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev]);
  };

  const handleFetchServer = async () => {
    if (!isOnline) {
      addLog("Cannot fetch server state: Device is offline.");
      return;
    }
    const result = await fetchServerState(isOnline);
    if (result.success && result.state) {
      setServerState(result.state);
      addLog("Fetched latest server state.");
    } else {
      addLog(`Failed to fetch server state: ${result.error}`);
    }
  };

  const handleSync = async () => {
    if (pendingOperations.length === 0) {
      addLog("No pending operations to sync.");
      // Even if no operations, we can fetch latest state to get updates from other devices
      const result = await fetchServerState(isOnline);
      if (result.success && result.state) {
        applyServerState(result.state);
        setServerState(result.state);
        addLog("Synced state from server (fetched updates).");
      } else {
        addLog(`Fetch sync updates failed: ${result.error}`);
      }
      return;
    }

    setSyncing(true);
    addLog(`Initiating sync for ${pendingOperations.length} pending operations...`);
    
    // Snapshot of operations being sent
    const opsToSync = [...pendingOperations];
    const opIds = opsToSync.map(op => op.operationId);

    const result = await performSync(opsToSync, isOnline);
    setSyncing(false);

    if (result.success && result.state) {
      // Apply new server state locally
      applyServerState(result.state);
      setServerState(result.state);
      // Clear operations that were successfully sent and processed
      clearPendingOps(opIds);
      addLog("Sync completed successfully. Local state updated and operations cleared.");
    } else {
      addLog(`Sync failed: ${result.error}`);
    }
  };

  return (
    <div>
      <div className="card">
        <h2 style={{ margin: '0 0 1rem 0' }}>Developer Control Panel & Device Simulation</h2>
        <p style={{ margin: '0 0 1.5rem 0', color: '#4a5568' }}>
          Simulate two distinct devices by opening different browser tabs with 
          <a href="?device=A" style={{ marginLeft: '0.25rem', fontWeight: 'bold', color: '#3182ce' }}>?device=A</a> and 
          <a href="?device=B" style={{ marginLeft: '0.25rem', fontWeight: 'bold', color: '#3182ce' }}>?device=B</a>.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'center', backgroundColor: '#edf2f7', padding: '1rem', borderRadius: '6px' }}>
          <div>
            <strong>Active Device ID: </strong> 
            <span style={{ fontSize: '1.2rem', color: '#2b6cb0', fontWeight: 'bold' }}>{deviceId}</span>
          </div>
          <div>
            <strong>Network Status: </strong>
            <span 
              className={`status-badge ${isOnline ? 'status-DONE' : 'status-NOT_STARTED'}`}
              style={{ fontSize: '1rem', padding: '0.4rem 0.8rem' }}
            >
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
          <div>
            <strong>Pending Operations: </strong>
            <span style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>{pendingOperations.length}</span>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={toggleOnline} className="secondary">
              Toggle Network (Mock {isOnline ? 'Offline' : 'Online'})
            </button>
            <button onClick={handleSync} disabled={syncing} style={{ backgroundColor: '#3182ce' }}>
              {syncing ? 'Syncing...' : 'Sync Now 🔄'}
            </button>
            <button onClick={handleFetchServer} className="secondary">
              Refresh Server State
            </button>
          </div>
        </div>
      </div>

      <div className="grid">
        {/* Local Side */}
        <div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '600px' }}>
            <h3>📱 Client Device (Local Storage)</h3>
            
            <div style={{ marginBottom: '1rem' }}>
              <strong>Pending Operations Log:</strong>
              <div style={{ maxHeight: '120px', overflowY: 'auto', border: '1px solid #cbd5e0', padding: '0.5rem', borderRadius: '4px', marginTop: '0.25rem', fontSize: '0.85rem', background: '#fff' }}>
                {pendingOperations.length === 0 ? (
                  <span style={{ color: '#a0aec0', fontStyle: 'italic' }}>No pending operations queued.</span>
                ) : (
                  pendingOperations.map((op, idx) => (
                    <div key={op.operationId} style={{ borderBottom: '1px solid #edf2f7', paddingBottom: '0.25rem', marginBottom: '0.25rem' }}>
                      {idx + 1}. <strong>{op.type}</strong> | Entity: {op.entityId} (v{op.version})
                    </div>
                  ))
                )}
              </div>
            </div>

            <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
              <strong>Local State Snapshot:</strong>
              <pre style={{ flexGrow: 1, margin: '0.25rem 0 0 0', maxHeight: '350px' }}>
                {JSON.stringify({
                  coins: localState.coins,
                  streak: localState.streak,
                  focusMinutes: localState.focusMinutes,
                  sessionsCount: Object.keys(localState.sessions).length,
                  tasks: Object.values(localState.tasks).map(t => ({ id: t.id, status: t.status, version: t.version, deleted: t.deleted }))
                }, null, 2)}
              </pre>
            </div>
          </div>
        </div>

        {/* Server Side */}
        <div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '600px' }}>
            <h3>🖥️ Sync Server (JSON Files)</h3>

            <div style={{ marginBottom: '1rem' }}>
              <strong>Sync Console Logs:</strong>
              <div style={{ height: '120px', overflowY: 'auto', border: '1px solid #2d3748', background: '#1a202c', color: '#48bb78', padding: '0.5rem', borderRadius: '4px', fontFamily: 'monospace', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                {syncLogs.length === 0 ? (
                  <span style={{ color: '#718096', fontStyle: 'italic' }}>No logs yet. Perform actions to see sync events.</span>
                ) : (
                  syncLogs.map((log, idx) => <div key={idx}>{log}</div>)
                )}
              </div>
            </div>

            <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
              <strong>Server State Snapshot:</strong>
              {serverState ? (
                <pre style={{ flexGrow: 1, margin: '0.25rem 0 0 0', maxHeight: '350px' }}>
                  {JSON.stringify({
                    coins: serverState.coins,
                    streak: serverState.streak,
                    focusMinutes: serverState.focusMinutes,
                    sessionsCount: Object.keys(serverState.sessions).length,
                    tasks: Object.values(serverState.tasks).map((t: any) => ({ id: t.id, status: t.status, version: t.version, deleted: t.deleted }))
                  }, null, 2)}
                </pre>
              ) : (
                <div style={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#edf2f7', border: '1px dashed #cbd5e0', color: '#718096', fontStyle: 'italic', borderRadius: '4px', marginTop: '0.25rem' }}>
                  Click "Refresh Server State" to load.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
