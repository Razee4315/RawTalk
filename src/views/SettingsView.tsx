/**
 * RawTalk - SettingsView
 * Compact theme selection and app info
 */

import { useTheme } from '../hooks/useTheme';
import type { Theme } from '../lib/types';
import styles from './SettingsView.module.css';

interface SettingsViewProps {
    onClose: () => void;
}

// Theme cards data
const THEMES: { id: Theme; name: string; colors: string[] }[] = [
    { id: 'obsidian', name: 'Obsidian', colors: ['#0B0F1A', '#38BDF8'] },
    { id: 'phosphor', name: 'Phosphor', colors: ['#0A0D0A', '#22C55E'] },
    { id: 'snowfall', name: 'Snowfall', colors: ['#F8FAFC', '#0284C7'] },
];

// Icons
const CheckIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const CloseIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
);

const GithubIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
);

export function SettingsView({ onClose }: SettingsViewProps) {
    const { theme, setTheme } = useTheme();

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <header className={styles.header}>
                    <span className={styles.title}>Settings</span>
                    <button className={styles.closeButton} onClick={onClose} aria-label="Close">
                        <CloseIcon />
                    </button>
                </header>

                {/* Theme Section */}
                <section className={styles.section}>
                    <span className={styles.label}>Theme</span>
                    <div className={styles.themeRow}>
                        {THEMES.map((t) => (
                            <button
                                key={t.id}
                                className={`${styles.themeButton} ${theme === t.id ? styles.active : ''}`}
                                onClick={() => setTheme(t.id)}
                                title={t.name}
                            >
                                <div className={styles.colorDot} style={{ backgroundColor: t.colors[0] }}>
                                    <div className={styles.accentDot} style={{ backgroundColor: t.colors[1] }} />
                                </div>
                                <span className={styles.themeName}>{t.name}</span>
                                {theme === t.id && <CheckIcon />}
                            </button>
                        ))}
                    </div>
                </section>

                {/* Divider */}
                <div className={styles.divider} />

                {/* About */}
                <section className={styles.section}>
                    <div className={styles.about}>
                        <span className={styles.appName}>RawTalk</span>
                        <span className={styles.tagline}>Ephemeral · Encrypted · Direct</span>
                    </div>
                    <a
                        href="https://github.com/Razee4315"
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.author}
                    >
                        <GithubIcon />
                        <span>Saqlain Abbas</span>
                    </a>
                </section>
            </div>
        </div>
    );
}
