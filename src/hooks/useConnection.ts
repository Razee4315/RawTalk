/**
 * RawTalk - useConnection Hook
 * Manages connection state and Tauri IPC
 */

import { useState, useCallback, useEffect } from 'react';
import type {
    ConnectionStatus,
    ConnectionInfo,
    SessionConfig,
    JoinConfig,
    ConnectionError,
} from '../lib/types';
import * as tauri from '../lib/tauri';

interface UseConnectionReturn {
    status: ConnectionStatus;
    info: ConnectionInfo | null;
    error: ConnectionError | null;
    hostSession: (config: SessionConfig) => Promise<void>;
    joinSession: (config: JoinConfig) => Promise<void>;
    disconnect: () => Promise<void>;
    clearError: () => void;
}

export function useConnection(): UseConnectionReturn {
    const [status, setStatus] = useState<ConnectionStatus>('disconnected');
    const [info, setInfo] = useState<ConnectionInfo | null>(null);
    const [error, setError] = useState<ConnectionError | null>(null);

    // Set up event listeners
    useEffect(() => {
        let unlistenConnection: (() => void) | undefined;

        const setupListeners = async () => {
            unlistenConnection = await tauri.onConnectionStatusChange((event) => {
                setStatus(event.status);
                if (event.info) {
                    setInfo(event.info);
                }
                if (event.error) {
                    setError(event.error);
                }
            });
        };

        setupListeners();

        return () => {
            unlistenConnection?.();
        };
    }, []);

    const hostSession = useCallback(async (config: SessionConfig) => {
        setError(null);
        setStatus('connecting');

        try {
            const connectionInfo = await tauri.hostSession(config);
            setInfo(connectionInfo);
            setStatus('connected');
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Failed to start session';
            setError({ code: 'HOST_ERROR', message: errorMessage });
            setStatus('error');
        }
    }, []);

    const joinSession = useCallback(async (config: JoinConfig) => {
        setError(null);
        setStatus('connecting');

        try {
            const connectionInfo = await tauri.joinSession(config);
            setInfo(connectionInfo);
            setStatus('connected');
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Failed to join session';
            setError({ code: 'JOIN_ERROR', message: errorMessage });
            setStatus('error');
        }
    }, []);

    const disconnect = useCallback(async () => {
        try {
            await tauri.disconnect();
        } catch {
            // Ignore disconnect errors
        } finally {
            setStatus('disconnected');
            setInfo(null);
            setError(null);
        }
    }, []);

    const clearError = useCallback(() => {
        setError(null);
        if (status === 'error') {
            setStatus('disconnected');
        }
    }, [status]);

    return {
        status,
        info,
        error,
        hostSession,
        joinSession,
        disconnect,
        clearError,
    };
}
