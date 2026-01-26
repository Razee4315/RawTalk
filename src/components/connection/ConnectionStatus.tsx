/**
 * RawTalk - ConnectionStatus Component
 * Visual indicator for connection state
 */

import { Badge } from '../ui/Badge';
import type { ConnectionStatus as ConnectionStatusType } from '../../lib/types';
import styles from './ConnectionStatus.module.css';

interface ConnectionStatusProps {
    status: ConnectionStatusType;
    showLabel?: boolean;
}

export function ConnectionStatus({ status, showLabel = true }: ConnectionStatusProps) {
    const getConfig = () => {
        switch (status) {
            case 'connected':
                return {
                    variant: 'success' as const,
                    label: 'Connected',
                    pulse: false,
                };
            case 'connecting':
                return {
                    variant: 'warning' as const,
                    label: 'Connecting...',
                    pulse: true,
                };
            case 'error':
                return {
                    variant: 'error' as const,
                    label: 'Connection Error',
                    pulse: false,
                };
            default:
                return {
                    variant: 'default' as const,
                    label: 'Disconnected',
                    pulse: false,
                };
        }
    };

    const config = getConfig();

    return (
        <div className={styles.container}>
            <div className={`${styles.indicator} ${styles[status]}`}>
                <span className={styles.dot} />
                {config.pulse && <span className={styles.ring} />}
            </div>
            {showLabel && (
                <Badge variant={config.variant} size="sm" pulse={config.pulse}>
                    {config.label}
                </Badge>
            )}
        </div>
    );
}
