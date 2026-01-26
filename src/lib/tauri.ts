/**
 * RawTalk - Tauri IPC Wrapper Functions
 * Type-safe wrappers for Rust backend commands
 */

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
    ConnectionInfo,
    SessionConfig,
    JoinConfig,
    Message,
    MessageReceivedEvent,
    ConnectionStatusEvent,
    EncryptionStatusEvent,
} from './types';

// =============================================================================
// Connection Commands
// =============================================================================

/**
 * Start hosting a new chat session
 */
export async function hostSession(config: SessionConfig): Promise<ConnectionInfo> {
    return invoke<ConnectionInfo>('host_session', {
        port: config.port,
        secret: config.secret,
    });
}

/**
 * Join an existing chat session
 */
export async function joinSession(config: JoinConfig): Promise<ConnectionInfo> {
    return invoke<ConnectionInfo>('join_session', {
        ip: config.ip,
        port: config.port,
        secret: config.secret,
    });
}

/**
 * Disconnect from the current session
 */
export async function disconnect(): Promise<void> {
    return invoke('disconnect');
}

/**
 * Get current connection info
 */
export async function getConnectionInfo(): Promise<ConnectionInfo | null> {
    return invoke<ConnectionInfo | null>('get_connection_info');
}

// =============================================================================
// Message Commands
// =============================================================================

/**
 * Send an encrypted message to the peer
 */
export async function sendMessage(content: string): Promise<Message> {
    return invoke<Message>('send_message', { content });
}

// =============================================================================
// Event Listeners
// =============================================================================

/**
 * Listen for incoming messages
 */
export function onMessageReceived(
    callback: (event: MessageReceivedEvent) => void
): Promise<UnlistenFn> {
    return listen<MessageReceivedEvent>('message-received', (event) => {
        callback(event.payload);
    });
}

/**
 * Listen for connection status changes
 */
export function onConnectionStatusChange(
    callback: (event: ConnectionStatusEvent) => void
): Promise<UnlistenFn> {
    return listen<ConnectionStatusEvent>('connection-status', (event) => {
        callback(event.payload);
    });
}

/**
 * Listen for encryption status changes
 */
export function onEncryptionStatusChange(
    callback: (event: EncryptionStatusEvent) => void
): Promise<UnlistenFn> {
    return listen<EncryptionStatusEvent>('encryption-status', (event) => {
        callback(event.payload);
    });
}

// =============================================================================
// Window Commands
// =============================================================================

/**
 * Minimize the window
 */
export async function minimizeWindow(): Promise<void> {
    return invoke('minimize_window');
}

/**
 * Maximize/unmaximize the window
 */
export async function toggleMaximize(): Promise<void> {
    return invoke('toggle_maximize');
}

/**
 * Close the window
 */
export async function closeWindow(): Promise<void> {
    return invoke('close_window');
}

// =============================================================================
// Utility Commands
// =============================================================================

/**
 * Generate a random shared secret
 */
export async function generateSecret(): Promise<string> {
    return invoke<string>('generate_secret');
}

/**
 * Get the local IP address
 */
export async function getLocalIp(): Promise<string> {
    return invoke<string>('get_local_ip');
}

/**
 * Copy text to clipboard
 */
export async function copyToClipboard(text: string): Promise<void> {
    return invoke('copy_to_clipboard', { text });
}
