/**
 * RawTalk - ChatHeader Component
 * Displays peer info, connection status, and session controls
 */

import { useState, useEffect } from 'react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import type { ConnectionInfo, EncryptionStatus } from '../../lib/types';
import styles from './ChatHeader.module.css';

interface ChatHeaderProps {
    peerInfo: ConnectionInfo;
    onDisconnect: () => void;
}

// Shield icon for encryption
const ShieldIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
            d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <path
            d="M9 12l2 2 4-4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

// Disconnect icon
const DisconnectIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
            d="M18 6L6 18M6 6l12 12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
        />
    </svg>
);

function formatDuration(startTime: number): string {
    const seconds = Math.floor((Date.now() - startTime) / 1000);
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function getEncryptionBadge(status: EncryptionStatus) {
    switch (status) {
        case 'active':
            return <Badge variant="success" size="sm">🔒 E2E Encrypted</Badge>;
        case 'handshaking':
            return <Badge variant="warning" size="sm" pulse>🔐 Handshaking</Badge>;
        default:
            return <Badge variant="error" size="sm">⚠️ Not Encrypted</Badge>;
    }
}

export function ChatHeader({ peerInfo, onDisconnect }: ChatHeaderProps) {
    const [duration, setDuration] = useState('00:00');

    // Update session duration every second
    useEffect(() => {
        const interval = setInterval(() => {
            setDuration(formatDuration(peerInfo.connectedAt));
        }, 1000);

        return () => clearInterval(interval);
    }, [peerInfo.connectedAt]);

    // Generate anonymous identifier from peer ID
    const anonymousId = peerInfo.peerId.slice(0, 8).toUpperCase();

    return (
        <header className={styles.header}>
            <div className={styles.peerInfo}>
                {/* Peer Avatar */}
                <div className={styles.avatar}>
                    <ShieldIcon />
                </div>

                {/* Peer Details */}
                <div className={styles.details}>
                    <div className={styles.peerId}>
                        <span className={styles.label}>Peer</span>
                        <code className={styles.id}>{anonymousId}</code>
                    </div>
                    {getEncryptionBadge(peerInfo.encryptionStatus)}
                </div>
            </div>

            <div className={styles.meta}>
                {/* Session Timer */}
                <div className={styles.timer} title="Session duration (ephemeral)">
                    <span className={styles.timerIcon}>⏱</span>
                    <span className={styles.timerValue}>{duration}</span>
                </div>

                {/* Disconnect Button */}
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onDisconnect}
                    iconLeft={<DisconnectIcon />}
                >
                    End Session
                </Button>
            </div>
        </header>
    );
}
