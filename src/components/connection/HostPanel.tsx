/**
 * RawTalk - HostPanel Component
 * UI for hosting a new chat session
 */

import { useState } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import type { SessionConfig } from '../../lib/types';
import styles from './HostPanel.module.css';

interface HostPanelProps {
    onHost: (config: SessionConfig) => void;
    isLoading?: boolean;
    localIp?: string;
}

// Generate random 6-character secret
function generateSecret(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// User icon
const UserIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
        <path d="M4 20c0-4 4-6 8-6s8 2 8 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
);

// Copy icon
const CopyIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" strokeWidth="2" />
        <path
            d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"
            stroke="currentColor"
            strokeWidth="2"
        />
    </svg>
);

// Refresh icon
const RefreshIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path
            d="M1 4v6h6M23 20v-6h-6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <path
            d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

export function HostPanel({ onHost, isLoading = false, localIp = '...' }: HostPanelProps) {
    const [nickname, setNickname] = useState('');
    const [port, setPort] = useState('7777');
    const [secret, setSecret] = useState(generateSecret);
    const [copied, setCopied] = useState(false);

    const handleRegenerateSecret = () => {
        setSecret(generateSecret());
    };

    const handleCopyInfo = async () => {
        const info = `${localIp}:${port} | ${secret}`;
        await navigator.clipboard.writeText(info);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleHost = () => {
        const portNum = parseInt(port, 10);
        if (portNum >= 1024 && portNum <= 65535 && secret.length >= 4 && nickname.trim()) {
            onHost({ port: portNum, secret, nickname: nickname.trim() });
        }
    };

    const connectionString = `${localIp}:${port}`;
    const isValidPort = parseInt(port, 10) >= 1024 && parseInt(port, 10) <= 65535;
    const canHost = isValidPort && secret.length >= 4 && nickname.trim().length > 0;

    return (
        <div className={styles.panel}>
            <div className={styles.header}>
                <h3 className={styles.title}>Host Session</h3>
                <p className={styles.subtitle}>
                    Create a new encrypted chat room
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

                {/* Port Input */}
                <div className={styles.field}>
                    <label className={styles.label}>Port</label>
                    <Input
                        type="number"
                        value={port}
                        onChange={setPort}
                        placeholder="7777"
                        error={!isValidPort ? 'Port must be 1024-65535' : undefined}
                    />
                </div>

                {/* Secret Input */}
                <div className={styles.field}>
                    <label className={styles.label}>Shared Secret</label>
                    <div className={styles.secretRow}>
                        <code className={styles.secretCode}>{secret}</code>
                        <button
                            className={styles.iconButton}
                            onClick={handleRegenerateSecret}
                            title="Generate new secret"
                        >
                            <RefreshIcon />
                        </button>
                    </div>
                    <span className={styles.hint}>
                        Share this secret with peers to authenticate
                    </span>
                </div>

                {/* Connection Info Preview */}
                <div className={styles.preview}>
                    <span className={styles.previewLabel}>Share this with your peer:</span>
                    <div className={styles.previewBox}>
                        <code>{connectionString}</code>
                        <span className={styles.separator}>|</span>
                        <code>{secret}</code>
                        <button
                            className={`${styles.copyButton} ${copied ? styles.copied : ''}`}
                            onClick={handleCopyInfo}
                            title="Copy connection info"
                        >
                            {copied ? '✓' : <CopyIcon />}
                        </button>
                    </div>
                </div>
            </div>

            <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handleHost}
                loading={isLoading}
                disabled={!canHost}
            >
                Start Hosting
            </Button>
        </div>
    );
}
