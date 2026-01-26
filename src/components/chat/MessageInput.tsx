/**
 * RawTalk - MessageInput Component
 * Auto-resizing textarea with send functionality
 */

import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { Button } from '../ui/Button';
import styles from './MessageInput.module.css';

interface MessageInputProps {
    onSend: (content: string) => void;
    disabled?: boolean;
    placeholder?: string;
}

// Send icon
const SendIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path
            d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

// Lock icon
const LockIcon = () => (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
        <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
        <path
            d="M5 7V5a3 3 0 1 1 6 0v2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
        />
    </svg>
);

const MAX_LENGTH = 2000;

export function MessageInput({
    onSend,
    disabled = false,
    placeholder = 'Type a message...',
}: MessageInputProps) {
    const [value, setValue] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Auto-resize textarea
    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = `${Math.min(textarea.scrollHeight, 150)}px`;
        }
    }, [value]);

    const handleSend = () => {
        const trimmed = value.trim();
        if (trimmed && !disabled) {
            onSend(trimmed);
            setValue('');
            textareaRef.current?.focus();
        }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        // Send on Enter (without Shift)
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const charCount = value.length;
    const isOverLimit = charCount > MAX_LENGTH;
    const canSend = value.trim().length > 0 && !isOverLimit && !disabled;

    return (
        <div className={styles.container}>
            <div className={styles.inputWrapper}>
                <div className={styles.encryptedBadge}>
                    <LockIcon />
                    <span>Encrypted</span>
                </div>

                <textarea
                    ref={textareaRef}
                    className={styles.textarea}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    disabled={disabled}
                    rows={1}
                    aria-label="Message input"
                />

                <div className={styles.actions}>
                    {charCount > MAX_LENGTH * 0.8 && (
                        <span className={`${styles.charCount} ${isOverLimit ? styles.overLimit : ''}`}>
                            {charCount}/{MAX_LENGTH}
                        </span>
                    )}

                    <Button
                        variant="primary"
                        size="sm"
                        onClick={handleSend}
                        disabled={!canSend}
                        iconRight={<SendIcon />}
                        aria-label="Send message"
                    >
                        Send
                    </Button>
                </div>
            </div>

            <div className={styles.hint}>
                <kbd>Enter</kbd> to send · <kbd>Shift</kbd>+<kbd>Enter</kbd> for new line
            </div>
        </div>
    );
}
