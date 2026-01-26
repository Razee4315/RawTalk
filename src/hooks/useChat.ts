/**
 * RawTalk - useChat Hook
 * Manages chat messages and message sending
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import type { Message, MessageStatus } from '../lib/types';
import * as tauri from '../lib/tauri';

interface UseChatReturn {
    messages: Message[];
    sendMessage: (content: string) => Promise<void>;
    clearMessages: () => void;
    isTyping: boolean;
}

// Generate unique ID for messages
function generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useChat(): UseChatReturn {
    const [messages, setMessages] = useState<Message[]>([]);
    const [isTyping, setIsTyping] = useState(false);
    const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    // Set up message listener
    useEffect(() => {
        let unlisten: (() => void) | undefined;

        const setupListener = async () => {
            unlisten = await tauri.onMessageReceived((event) => {
                setMessages((prev) => [...prev, event.message]);

                // Show typing indicator briefly then hide
                setIsTyping(true);
                if (typingTimeoutRef.current) {
                    clearTimeout(typingTimeoutRef.current);
                }
                typingTimeoutRef.current = setTimeout(() => {
                    setIsTyping(false);
                }, 1000);
            });
        };

        setupListener();

        return () => {
            unlisten?.();
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }
        };
    }, []);

    const sendMessage = useCallback(async (content: string) => {
        if (!content.trim()) return;

        // Optimistically add message
        const optimisticMessage: Message = {
            id: generateId(),
            content: content.trim(),
            timestamp: Date.now(),
            sender: 'self',
            status: 'sending',
            encrypted: true,
        };

        setMessages((prev) => [...prev, optimisticMessage]);

        try {
            const sentMessage = await tauri.sendMessage(content.trim());

            // Update message with confirmed data
            setMessages((prev) =>
                prev.map((msg) =>
                    msg.id === optimisticMessage.id
                        ? { ...sentMessage, status: 'sent' as MessageStatus }
                        : msg
                )
            );
        } catch {
            // Mark message as failed
            setMessages((prev) =>
                prev.map((msg) =>
                    msg.id === optimisticMessage.id
                        ? { ...msg, status: 'failed' as MessageStatus }
                        : msg
                )
            );
        }
    }, []);

    const clearMessages = useCallback(() => {
        setMessages([]);
    }, []);

    return {
        messages,
        sendMessage,
        clearMessages,
        isTyping,
    };
}
