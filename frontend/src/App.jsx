import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import Toast from './components/Toast';

// Pages
import SearchCards from './pages/SearchCards';
import Dashboard from './pages/Dashboard';
import BoxManagement from './pages/BoxManagement';
import CardManagement from './pages/CardManagement';
import ModelManagement from './pages/ModelManagement';
import Settings from './pages/Settings';

import { api, getBackendConfig, saveBackendConfig } from './services/api';

function AppContent() {
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const [backendConnected, setBackendConnected] = useState(false);
  const [openCardCreate, setOpenCardCreate] = useState(false);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
  };

  useEffect(() => {
    // Sync shared configuration from server (syncs laptop and phone automatically)
    fetch('/api-config')
      .then(r => r.json())
      .then(serverCfg => {
        if (serverCfg && (serverCfg.supabaseUrl || serverCfg.gasUrl || serverCfg.ocrEngine || serverCfg.groqApiKey || serverCfg.ocrSpaceApiKey)) {
          saveBackendConfig(serverCfg);
        }
      })
      .catch(() => {})
      .finally(() => {
        checkBackend();
      });
  }, []);

  const checkBackend = async () => {
    const config = getBackendConfig();
    if (config.backendType === 'supabase' || (config.backendType === 'gas' && config.gasUrl)) {
      try {
        const res = await api.checkConnection();
        setBackendConnected(Boolean(res.connected));
      } catch (e) {
        setBackendConnected(false);
      }
    } else {
      setBackendConnected(false);
    }
  };

  const handleDashboardAddCard = () => {
    setOpenCardCreate(true);
    navigate('/cards');
  };

  const handleDashboardAddBox = () => {
    navigate('/boxes');
  };

  const handleDashboardAddModel = () => {
    navigate('/models');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row text-slate-800">
      {/* Toast Notification Container */}
      <Toast toast={toast} onClose={() => setToast(null)} />

      {/* Desktop Sidebar Navigation */}
      <Sidebar backendConnected={backendConnected} />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <Navbar backendConnected={backendConnected} />

        {/* Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <Routes>
            {/* Default Landing Page is Search Cards screen */}
            <Route path="/" element={<Navigate to="/search" replace />} />
            <Route path="/search" element={<SearchCards showToast={showToast} />} />
            <Route
              path="/dashboard"
              element={
                <Dashboard
                  onOpenAddCard={handleDashboardAddCard}
                  onOpenAddBox={handleDashboardAddBox}
                  onOpenAddModel={handleDashboardAddModel}
                />
              }
            />
            <Route
              path="/cards"
              element={
                <CardManagement
                  showToast={showToast}
                  openCreateModalOnMount={openCardCreate}
                  resetOpenCreate={() => setOpenCardCreate(false)}
                />
              }
            />
            <Route path="/boxes" element={<BoxManagement showToast={showToast} />} />
            <Route path="/models" element={<ModelManagement showToast={showToast} />} />
            <Route
              path="/settings"
              element={<Settings showToast={showToast} onConfigUpdated={checkBackend} />}
            />
            {/* Fallback to /search */}
            <Route path="*" element={<Navigate to="/search" replace />} />
          </Routes>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <MobileBottomNav />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
