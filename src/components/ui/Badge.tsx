/**
 * RawTalk - Badge Component
 * Status indicators and labels
 */

import type { BadgeProps } from '../../lib/types';
import styles from './Badge.module.css';

export function Badge({
    variant = 'default',
    size = 'md',
    pulse = false,
    children,
    className = '',
}: BadgeProps) {
    return (
        <span
            className={`
        ${styles.badge}
        ${styles[variant]}
        ${styles[size]}
        ${pulse ? styles.pulse : ''}
        ${className}
      `}
        >
            {(variant === 'success' || variant === 'warning' || variant === 'error') && (
                <span className={styles.dot} />
            )}
            {children}
        </span>
    );
}
