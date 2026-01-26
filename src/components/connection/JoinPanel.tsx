/**
 * RawTalk - JoinPanel Component
 * UI for joining an existing chat session
 */

import { useState } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import type { JoinConfig, ConnectionError } from '../../lib/types';
import styles from './JoinPanel.module.css';

interface JoinPanelProps {
    onJoin: (config: JoinConfig) => void;
    isLoading?: boolean;
    error?: ConnectionError | null;
}

// User icon
const UserIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
        <path d="M4 20c0-4 4-6 8-6s8 2 8 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
);

// Globe icon
const GlobeIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
        <ellipse cx="12" cy="12" rx="4" ry="10" stroke="currentColor" strokeWidth="2" />
        <path d="M2 12h20" stroke="currentColor" strokeWidth="2" />
    </svg>
);

// Key icon
const KeyIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <circle cx="7.5" cy="15.5" r="5" stroke="currentColor" strokeWidth="2" />
        <path
            d="M11 11l9-9m0 0v4m0-4h-4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

export function JoinPanel({ onJoin, isLoading = false, error }: JoinPanelProps) {
    const [nickname, setNickname] = useState('');
    const [address, setAddress] = useState('');
    const [secret, setSecret] = useState('');

    const handleJoin = () => {
        // Parse IP:port format
        const [ip, portStr] = address.split(':');
        const port = parseInt(portStr, 10);

        if (ip && port && secret.length >= 4 && nickname.trim()) {
            onJoin({ ip, port, secret: secret.toUpperCase(), nickname: nickname.trim() });
        }
    };

    // Validate address format (IP:Port)
    const isValidAddress = () => {
        const parts = address.split(':');
        if (parts.length !== 2) return false;
        const port = parseInt(parts[1], 10);
        return parts[0].length > 0 && port >= 1024 && port <= 65535;
    };

    const canJoin = isValidAddress() && secret.length >= 4 && nickname.trim().length > 0;

    return (
        <div className={styles.panel}>
            <div className={styles.header}>
                <h3 className={styles.title}>Join Session</h3>
                <p className={styles.subtitle}>
                    Connect to an existing chat room
                </p>
            </div>

            <div className={styles.form}>
                {/* Nickname Input */}
                <div className={styles.field}>
                    <label className={styles.label}>Your Nickname</label>
                    <Input
                        value={nickname}
                        onChange={setNickname}
                        placeholder="Enter your nickname"
                        icon={<UserIcon />}
                        autoFocus
                    />
                </div>

                {/* Address Input */}
                <div className={styles.field}>
                    <label className={styles.label}>Host Address</label>
                    <Input
                        value={address}
                        onChange={setAddress}
                        placeholder="192.168.1.100:7777"
                        icon={<GlobeIcon />}
                    />
                    <span className={styles.hint}>Format: IP:Port</span>
                </div>

                {/* Secret Input */}
                <div className={styles.field}>
                    <label className={styles.label}>Shared Secret</label>
                    <Input
                        value={secret}
                        onChange={(v) => setSecret(v.toUpperCase())}
                        placeholder="ABC123"
                        icon={<KeyIcon />}
                    />
                    <span className={styles.hint}>Get this from the host</span>
                </div>

                {/* Error Display */}
                {error && (
                    <div className={styles.error}>
                        <span className={styles.errorIcon}>⚠️</span>
                        <span className={styles.errorText}>{error.message}</span>
                    </div>
                )}
            </div>

            <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handleJoin}
                loading={isLoading}
                disabled={!canJoin}
            >
                Connect
            </Button>

            <p className={styles.note}>
                Connection is peer-to-peer. No data goes through servers.
            </p>
        </div>
    );
}
