/**
 * RawTalk - Button Component
 * Primary interactive element with multiple variants
 */

import { forwardRef } from 'react';
import type { ButtonProps } from '../../lib/types';
import styles from './Button.module.css';

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            variant = 'primary',
            size = 'md',
            loading = false,
            disabled = false,
            iconLeft,
            iconRight,
            fullWidth = false,
            children,
            onClick,
            type = 'button',
            className = '',
        },
        ref
    ) => {
        const isDisabled = disabled || loading;

        return (
            <button
                ref={ref}
                type={type}
                onClick={onClick}
                disabled={isDisabled}
                className={`
          ${styles.button}
          ${styles[variant]}
          ${styles[size]}
          ${fullWidth ? styles.fullWidth : ''}
          ${loading ? styles.loading : ''}
          ${className}
        `}
            >
                {loading && (
                    <span className={styles.spinner}>
                        <svg viewBox="0 0 24 24" fill="none" className={styles.spinnerIcon}>
                            <circle
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeDasharray="32"
                                strokeDashoffset="12"
                            />
                        </svg>
                    </span>
                )}
                {!loading && iconLeft && <span className={styles.iconLeft}>{iconLeft}</span>}
                <span className={styles.label}>{children}</span>
                {!loading && iconRight && <span className={styles.iconRight}>{iconRight}</span>}
            </button>
        );
    }
);

Button.displayName = 'Button';
