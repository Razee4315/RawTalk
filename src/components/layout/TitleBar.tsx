/**
 * RawTalk - TitleBar Component
 * Custom window title bar with drag region and controls
 */

import { useTheme } from '../../hooks/useTheme';
import { Badge } from '../ui/Badge';
import type { ConnectionStatus } from '../../lib/types';
import styles from './TitleBar.module.css';

// Icons as inline SVGs for native feel
const MinimizeIcon = () => (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
        <path d="M0 5h10" stroke="currentColor" strokeWidth="1.5" />
    </svg>
);

const MaximizeIcon = () => (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
        <rect x="0.5" y="0.5" width="9" height="9" stroke="currentColor" strokeWidth="1" fill="none" />
    </svg>
);

const CloseIcon = () => (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
        <path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
);

const ThemeIcon = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="4" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 1v2M8 13v2M1 8h2M13 8h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
);

interface TitleBarProps {
    connectionStatus?: ConnectionStatus;
}

export function TitleBar({ connectionStatus = 'disconnected' }: TitleBarProps) {
    const { cycleTheme, theme } = useTheme();

    const handleMinimize = async () => {
        const { invoke } = await import('@tauri-apps/api/core');
        invoke('minimize_window').catch(console.error);
    };

    const handleMaximize = async () => {
        const { invoke } = await import('@tauri-apps/api/core');
        invoke('toggle_maximize').catch(console.error);
    };

    const handleClose = async () => {
        const { invoke } = await import('@tauri-apps/api/core');
        invoke('close_window').catch(console.error);
    };

    const getConnectionBadge = () => {
        switch (connectionStatus) {
            case 'connected':
                return <Badge variant="success" size="sm">Encrypted</Badge>;
            case 'connecting':
                return <Badge variant="warning" size="sm" pulse>Connecting</Badge>;
            case 'error':
                return <Badge variant="error" size="sm">Error</Badge>;
            default:
                return null;
        }
    };

    return (
        <header className={styles.titleBar}>
            {/* Drag Region */}
            <div className={`${styles.dragRegion} drag-region`}>
                {/* Logo & Title */}
                <div className={styles.brand}>
                    <div className={styles.logo}>
                        <svg width="20" height="20" viewBox="0 0 200 200" fill="none">
                            <path
                                d="M50 60C50 54.4772 54.4772 50 60 50H140C145.523 50 150 54.4772 150 60V120C150 125.523 145.523 130 140 130H85L60 155V130C54.4772 130 50 125.523 50 120V60Z"
                                stroke="var(--accent)"
                                strokeWidth="12"
                                strokeLinejoin="round"
                            />
                            <path
                                d="M85 75L105 90L85 105"
                                stroke="var(--text-primary)"
                                strokeWidth="10"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                            <line
                                x1="115"
                                y1="105"
                                x2="125"
                                y2="105"
                                stroke="var(--text-primary)"
                                strokeWidth="10"
                                strokeLinecap="round"
                            />
                        </svg>
                    </div>
                    <span className={styles.title}>RawTalk</span>
                    {getConnectionBadge()}
                </div>
            </div>

            {/* Window Controls */}
            <div className={`${styles.controls} no-drag`}>
                {/* Theme Toggle */}
                <button
                    className={styles.controlButton}
                    onClick={cycleTheme}
                    title={`Theme: ${theme}`}
                    aria-label="Change theme"
                >
                    <ThemeIcon />
                </button>

                <div className={styles.divider} />

                {/* Window Buttons */}
                <button
                    className={styles.controlButton}
                    onClick={handleMinimize}
                    aria-label="Minimize"
                >
                    <MinimizeIcon />
                </button>
                <button
                    className={styles.controlButton}
                    onClick={handleMaximize}
                    aria-label="Maximize"
                >
                    <MaximizeIcon />
                </button>
                <button
                    className={`${styles.controlButton} ${styles.closeButton}`}
                    onClick={handleClose}
                    aria-label="Close"
                >
                    <CloseIcon />
                </button>
            </div>
        </header>
    );
}
