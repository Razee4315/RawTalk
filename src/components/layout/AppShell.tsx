/**
 * RawTalk - AppShell Component
 * Main application wrapper with background effects
 */

import type { ReactNode } from 'react';
import { TitleBar } from './TitleBar';
import type { ConnectionStatus } from '../../lib/types';
import styles from './AppShell.module.css';

interface AppShellProps {
    children: ReactNode;
    connectionStatus?: ConnectionStatus;
    onOpenSettings?: () => void;
}

export function AppShell({ children, connectionStatus, onOpenSettings }: AppShellProps) {
    return (
        <div className={styles.shell}>
            {/* Subtle background pattern */}
            <div className={styles.backgroundPattern} aria-hidden="true" />

            {/* Gradient overlay */}
            <div className={styles.gradientOverlay} aria-hidden="true" />

            {/* Title bar */}
            <TitleBar
                connectionStatus={connectionStatus}
                onOpenSettings={onOpenSettings}
            />

            {/* Main content */}
            <main className={styles.content}>
                {children}
            </main>
        </div>
    );
}
