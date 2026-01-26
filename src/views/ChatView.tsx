/**
 * RawTalk - ChatView
 * Main chat interface with messages and input
 */

import { ChatHeader } from '../components/chat/ChatHeader';
import { ChatList } from '../components/chat/ChatList';
import { MessageInput } from '../components/chat/MessageInput';
import type { Message, ConnectionInfo } from '../lib/types';
import styles from './ChatView.module.css';

interface ChatViewProps {
    messages: Message[];
    connectionInfo: ConnectionInfo;
    onSendMessage: (content: string) => void;
    onDisconnect: () => void;
    isTyping?: boolean;
}

export function ChatView({
    messages,
    connectionInfo,
    onSendMessage,
    onDisconnect,
    isTyping = false,
}: ChatViewProps) {
    return (
        <div className={styles.container}>
            <ChatHeader
                peerInfo={connectionInfo}
                onDisconnect={onDisconnect}
            />

            <ChatList
                messages={messages}
                isTyping={isTyping}
            />

            <MessageInput
                onSend={onSendMessage}
                disabled={connectionInfo.encryptionStatus !== 'active'}
                placeholder={
                    connectionInfo.encryptionStatus === 'active'
                        ? 'Type a message...'
                        : 'Waiting for encryption handshake...'
                }
            />
        </div>
    );
}
