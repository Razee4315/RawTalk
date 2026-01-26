/**
 * RawTalk - WelcomeView
 * Initial landing screen with Host/Join options
 */

import { useState } from 'react';
import { HostPanel } from '../components/connection/HostPanel';
import { JoinPanel } from '../components/connection/JoinPanel';
import type { SessionConfig, JoinConfig, ConnectionError } from '../lib/types';
import styles from './WelcomeView.module.css';

interface WelcomeViewProps {
    onHost: (config: SessionConfig) => void;
    onJoin: (config: JoinConfig) => void;
    isLoading?: boolean;
    error?: ConnectionError | null;
    localIp?: string;
}

type Mode = 'select' | 'host' | 'join';

// Logo component
function Logo() {
    return (
        <div className={styles.logo}>
            <svg width="64" height="64" viewBox="0 0 200 200" fill="none">
                <rect width="200" height="200" rx="48" fill="var(--bg-tertiary)" />
                <path
                    d="M50 60C50 54.4772 54.4772 50 60 50H140C145.523 50 150 54.4772 150 60V120C150 125.523 145.523 130 140 130H85L60 155V130C54.4772 130 50 125.523 50 120V60Z"
                    stroke="var(--accent)"
                    strokeWidth="8"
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
    );
}

// Arrow icon for back button
const ArrowLeftIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
            d="M19 12H5M5 12l7 7M5 12l7-7"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

// Server icon
const ServerIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <rect x="2" y="3" width="20" height="6" rx="2" stroke="currentColor" strokeWidth="2" />
        <rect x="2" y="15" width="20" height="6" rx="2" stroke="currentColor" strokeWidth="2" />
        <circle cx="6" cy="6" r="1" fill="currentColor" />
        <circle cx="6" cy="18" r="1" fill="currentColor" />
    </svg>
);

// Globe icon
const GlobeIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
        <ellipse cx="12" cy="12" rx="4" ry="10" stroke="currentColor" strokeWidth="2" />
        <path d="M2 12h20" stroke="currentColor" strokeWidth="2" />
    </svg>
);

export function WelcomeView({
    onHost,
    onJoin,
    isLoading = false,
    error,
    localIp,
}: WelcomeViewProps) {
    const [mode, setMode] = useState<Mode>('select');

    return (
        <div className={styles.container}>
            {mode !== 'select' && (
                <button className={styles.backButton} onClick={() => setMode('select')}>
                    <ArrowLeftIcon />
                    <span>Back</span>
                </button>
            )}

            <div className={styles.content}>
                {mode === 'select' ? (
                    <>
                        {/* Hero Section */}
                        <div className={styles.hero}>
                            <Logo />
                            <h1 className={styles.title}>RawTalk</h1>
                            <p className={styles.tagline}>Ephemeral. Encrypted. Direct.</p>
                        </div>

                        {/* Action Cards */}
                        <div className={styles.cards}>
                            <button className={styles.card} onClick={() => setMode('host')}>
                                <div className={styles.cardIcon}>
                                    <ServerIcon />
                                </div>
                                <div className={styles.cardContent}>
                                    <h3 className={styles.cardTitle}>Host Session</h3>
                                    <p className={styles.cardDescription}>
                                        Create a new encrypted chat room
                                    </p>
                                </div>
                            </button>

                            <button className={styles.card} onClick={() => setMode('join')}>
                                <div className={styles.cardIcon}>
                                    <GlobeIcon />
                                </div>
                                <div className={styles.cardContent}>
                                    <h3 className={styles.cardTitle}>Join Session</h3>
                                    <p className={styles.cardDescription}>
                                        Connect to an existing room
                                    </p>
                                </div>
                            </button>
                        </div>

                        {/* Privacy Note */}
                        <p className={styles.privacyNote}>
                            🔒 No history. No logs. No trace.
                        </p>
                    </>
                ) : mode === 'host' ? (
                    <HostPanel
                        onHost={onHost}
                        isLoading={isLoading}
                        localIp={localIp}
                    />
                ) : (
                    <JoinPanel
                        onJoin={onJoin}
                        isLoading={isLoading}
                        error={error}
                    />
                )}
            </div>
        </div>
    );
}
