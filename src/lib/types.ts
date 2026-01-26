/**
 * RawTalk - TypeScript Type Definitions
 * These interfaces mirror the Rust structs for type-safe IPC
 */

// =============================================================================
// Connection Types
// =============================================================================

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type EncryptionStatus = 'none' | 'handshaking' | 'active';

export interface ConnectionInfo {
    ip: string;
    port: number;
    peerId: string;
    peerNickname?: string;
    encryptionStatus: EncryptionStatus;
    connectedAt: number;
}

export interface SessionConfig {
    port: number;
    secret: string;
    nickname: string;
}

export interface JoinConfig {
    ip: string;
    port: number;
    secret: string;
    nickname: string;
}

export interface ConnectionError {
    code: string;
    message: string;
}

// =============================================================================
// Message Types
// =============================================================================

export type MessageSender = 'self' | 'peer';

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'failed';

export interface Message {
    id: string;
    content: string;
    timestamp: number;
    sender: MessageSender;
    senderName?: string;
    status: MessageStatus;
    encrypted: boolean;
}

export interface PendingMessage {
    content: string;
    timestamp: number;
}

// =============================================================================
// Theme Types
// =============================================================================

export type Theme = 'obsidian' | 'phosphor' | 'snowfall';

export interface ThemeConfig {
    id: Theme;
    name: string;
    description: string;
}

export const THEMES: ThemeConfig[] = [
    {
        id: 'obsidian',
        name: 'Obsidian',
        description: 'Deep dark with cyan accents',
    },
    {
        id: 'phosphor',
        name: 'Phosphor',
        description: 'Terminal green matrix style',
    },
    {
        id: 'snowfall',
        name: 'Snowfall',
        description: 'Clean light mode',
    },
];

// =============================================================================
// App State Types
// =============================================================================

export type ViewMode = 'welcome' | 'host' | 'join' | 'chat' | 'settings';

export interface AppState {
    view: ViewMode;
    theme: Theme;
    connection: ConnectionInfo | null;
    connectionStatus: ConnectionStatus;
    messages: Message[];
}

// =============================================================================
// Event Types (for Tauri event listeners)
// =============================================================================

export interface MessageReceivedEvent {
    message: Message;
}

export interface ConnectionStatusEvent {
    status: ConnectionStatus;
    info?: ConnectionInfo;
    error?: ConnectionError;
}

export interface EncryptionStatusEvent {
    status: EncryptionStatus;
}

// =============================================================================
// Component Props Types
// =============================================================================

export interface ButtonProps {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    disabled?: boolean;
    iconLeft?: React.ReactNode;
    iconRight?: React.ReactNode;
    fullWidth?: boolean;
    children: React.ReactNode;
    onClick?: () => void;
    type?: 'button' | 'submit' | 'reset';
    className?: string;
}

export interface InputProps {
    type?: 'text' | 'password' | 'number';
    placeholder?: string;
    value?: string;
    onChange?: (value: string) => void;
    onSubmit?: () => void;
    disabled?: boolean;
    error?: string;
    icon?: React.ReactNode;
    autoFocus?: boolean;
    className?: string;
}

export interface BadgeProps {
    variant?: 'default' | 'success' | 'warning' | 'error' | 'accent';
    size?: 'sm' | 'md';
    pulse?: boolean;
    children: React.ReactNode;
    className?: string;
}
