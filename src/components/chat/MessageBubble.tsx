/**
 * RawTalk - MessageBubble Component
 * Displays individual chat messages with encryption indicator
 */

import type { Message } from '../../lib/types';
import styles from './MessageBubble.module.css';

interface MessageBubbleProps {
    message: Message;
    showSender?: boolean;
}

// Lock icon for encryption indicator
const LockIcon = () => (
    <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
        <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
        <path
            d="M5 7V5a3 3 0 1 1 6 0v2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
        />
    </svg>
);

// Check icon for sent status
const CheckIcon = () => (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
        <path
            d="M3 8l3 3 7-7"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

// Double check for delivered
const DoubleCheckIcon = () => (
    <svg width="14" height="12" viewBox="0 0 18 16" fill="none">
        <path
            d="M1 8l3 3 7-7M6 8l3 3 7-7"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

function formatTime(timestamp: number): string {
    return new Date(timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function MessageBubble({ message, showSender = false }: MessageBubbleProps) {
    const { content, timestamp, sender, senderName, status, encrypted } = message;
    const isSelf = sender === 'self';

    const getStatusIcon = () => {
        if (!isSelf) return null;

        switch (status) {
            case 'sending':
                return <span className={styles.sending}>•</span>;
            case 'sent':
                return <CheckIcon />;
            case 'delivered':
                return <DoubleCheckIcon />;
            case 'failed':
                return <span className={styles.failed}>!</span>;
            default:
                return null;
        }
    };

    return (
        <div
            className={`
        ${styles.bubble}
        ${isSelf ? styles.self : styles.peer}
        ${status === 'sending' ? styles.animateSend : ''}
        ${!isSelf ? styles.animateReceive : ''}
      `}
        >
            {showSender && senderName && (
                <span className={styles.senderName}>{senderName}</span>
            )}
            <p className={`${styles.content} selectable message-content`}>
                {content}
            </p>
            <div className={styles.meta}>
                {encrypted && (
                    <span className={styles.encrypted} title="End-to-end encrypted">
                        <LockIcon />
                    </span>
                )}
                <span className={styles.time}>{formatTime(timestamp)}</span>
                <span className={styles.status}>{getStatusIcon()}</span>
            </div>
        </div>
    );
}
