/**
 * RawTalk - Main Application
 * Root component managing views and state
 */

import { useState, useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { WelcomeView } from './views/WelcomeView';
import { ChatView } from './views/ChatView';
import { SettingsView } from './views/SettingsView';
import { useTheme } from './hooks/useTheme';
import { useConnection } from './hooks/useConnection';
import { useChat } from './hooks/useChat';
import type { SessionConfig, JoinConfig, ViewMode } from './lib/types';
import './styles/globals.css';

function App() {
  // Initialize theme
  useTheme();

  // Connection state
  const {
    status: connectionStatus,
    info: connectionInfo,
    error: connectionError,
    hostSession,
    joinSession,
    disconnect,
  } = useConnection();

  // Chat state
  const { messages, sendMessage, clearMessages, isTyping } = useChat();

  // View state
  const [view, setView] = useState<ViewMode>('welcome');
  const [localIp, setLocalIp] = useState<string>('...');
  const [showSettings, setShowSettings] = useState(false);

  // Fetch local IP on mount
  useEffect(() => {
    const fetchLocalIp = async () => {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const ip = await invoke<string>('get_local_ip');
        setLocalIp(ip);
      } catch {
        setLocalIp('127.0.0.1');
      }
    };
    fetchLocalIp();
  }, []);

  // Switch to chat view when connected
  useEffect(() => {
    if (connectionStatus === 'connected' && connectionInfo) {
      setView('chat');
    }
  }, [connectionStatus, connectionInfo]);

  // Handle disconnect
  const handleDisconnect = async () => {
    await disconnect();
    clearMessages();
    setView('welcome');
  };

  // Handle host session
  const handleHost = async (config: SessionConfig) => {
    await hostSession(config);
  };

  // Handle join session
  const handleJoin = async (config: JoinConfig) => {
    await joinSession(config);
  };

  return (
    <AppShell
      connectionStatus={connectionStatus}
      onOpenSettings={() => setShowSettings(true)}
    >
      {view === 'welcome' ? (
        <WelcomeView
          onHost={handleHost}
          onJoin={handleJoin}
          isLoading={connectionStatus === 'connecting'}
          error={connectionError}
          localIp={localIp}
        />
      ) : view === 'chat' && connectionInfo ? (
        <ChatView
          messages={messages}
          connectionInfo={connectionInfo}
          onSendMessage={sendMessage}
          onDisconnect={handleDisconnect}
          isTyping={isTyping}
        />
      ) : null}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsView onClose={() => setShowSettings(false)} />
      )}
    </AppShell>
  );
}

export default App;
