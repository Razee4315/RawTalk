/**
 * RawTalk - ChatList Component
 * Scrollable message list with auto-scroll
 */

import { useRef, useEffect } from 'react';
import { MessageBubble } from './MessageBubble';
import type { Message } from '../../lib/types';
import styles from './ChatList.module.css';

interface ChatListProps {
    messages: Message[];
    isTyping?: boolean;
}

// Typing indicator dots
function TypingIndicator() {
    return (
        <div className={styles.typingIndicator}>
            <span className={styles.dot} />
            <span className={styles.dot} />
            <span className={styles.dot} />
        </div>
    );
}

export function ChatList({ messages, isTyping = false }: ChatListProps) {
    const listRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        const list = listRef.current;
        if (list) {
            list.scrollTo({
                top: list.scrollHeight,
                behavior: 'smooth',
            });
        }
    }, [messages.length, isTyping]);

    return (
        <div className={styles.container} ref={listRef}>
            {messages.length === 0 ? (
                <div className={styles.empty}>
                    <div className={styles.emptyIcon}>💬</div>
                    <p className={styles.emptyText}>No messages yet</p>
                    <p className={styles.emptyHint}>
                        Start the conversation. Messages are end-to-end encrypted.
                    </p>
                </div>
            ) : (
                <div className={styles.list}>
                    {messages.map((message, index) => {
                        // Show sender name if it's the first message from this sender
                        // or if the previous message was from a different sender
                        const prevMessage = messages[index - 1];
                        const showSender = !prevMessage || prevMessage.sender !== message.sender;
                        return (
                            <MessageBubble
                                key={message.id}
                                message={message}
                                showSender={showSender}
                            />
                        );
                    })}
                    {isTyping && <TypingIndicator />}
                </div>
            )}
        </div>
    );
}
