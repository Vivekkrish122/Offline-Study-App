import React, { useState } from 'react';
import { AppStoreProvider, useAppStore } from './store/appStore';
import { FocusPage } from './pages/FocusPage';
import { SyllabusPage } from './pages/SyllabusPage';
import { DevPanel } from './pages/DevPanel';

type Tab = 'focus' | 'syllabus' | 'dev';

const MainLayout: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('focus');
  const { deviceId, pendingOperations, isOnline } = useAppStore();

  return (
    <div>
      <header>
        <div className="header-container">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.5rem' }}>⚡</span>
            <h1 style={{ margin: 0, fontSize: '1.25rem' }}>Offline-First Study App</h1>
            <span style={{ backgroundColor: '#2d3748', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.8rem', marginLeft: '0.5rem' }}>
              Device {deviceId}
            </span>
          </div>
          <nav>
            <button 
              className={activeTab === 'focus' ? 'active' : ''} 
              onClick={() => setActiveTab('focus')}
            >
              🎯 Focus
            </button>
            <button 
              className={activeTab === 'syllabus' ? 'active' : ''} 
              onClick={() => setActiveTab('syllabus')}
            >
              📚 Syllabus
            </button>
            <button 
              className={activeTab === 'dev' ? 'active' : ''} 
              onClick={() => setActiveTab('dev')}
            >
              🛠️ Dev Panel 
              {pendingOperations.length > 0 && (
                <span style={{ marginLeft: '0.3rem', backgroundColor: '#e53e3e', color: 'white', borderRadius: '50%', padding: '0.1rem 0.4rem', fontSize: '0.75rem', fontWeight: 'bold' }}>
                  {pendingOperations.length}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      {!isOnline && (
        <div style={{ backgroundColor: '#ecc94b', color: '#744210', padding: '0.5rem 1rem', textAlign: 'center', fontSize: '0.9rem', fontWeight: 'bold' }}>
          ⚠️ You are currently in offline simulation mode. Progress will save locally and sync when you go online.
        </div>
      )}

      <main className="container">
        {activeTab === 'focus' && <FocusPage />}
        {activeTab === 'syllabus' && <SyllabusPage />}
        {activeTab === 'dev' && <DevPanel />}
      </main>
    </div>
  );
};

function App() {
  return (
    <AppStoreProvider>
      <MainLayout />
    </AppStoreProvider>
  );
}

export default App;
