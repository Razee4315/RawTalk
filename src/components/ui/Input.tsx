/**
 * RawTalk - Input Component
 * Styled text input with error states and icon support
 */

import { forwardRef, type KeyboardEvent } from 'react';
import type { InputProps } from '../../lib/types';
import styles from './Input.module.css';

export const Input = forwardRef<HTMLInputElement, InputProps>(
    (
        {
            type = 'text',
            placeholder = '',
            value,
            onChange,
            onSubmit,
            disabled = false,
            error,
            icon,
            autoFocus = false,
            className = '',
        },
        ref
    ) => {
        const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === 'Enter' && onSubmit) {
                e.preventDefault();
                onSubmit();
            }
        };

        return (
            <div className={`${styles.wrapper} ${className}`}>
                <div className={`${styles.inputContainer} ${error ? styles.error : ''}`}>
                    {icon && <span className={styles.icon}>{icon}</span>}
                    <input
                        ref={ref}
                        type={type}
                        placeholder={placeholder}
                        value={value}
                        onChange={(e) => onChange?.(e.target.value)}
                        onKeyDown={handleKeyDown}
                        disabled={disabled}
                        autoFocus={autoFocus}
                        className={`${styles.input} ${icon ? styles.hasIcon : ''}`}
                    />
                </div>
                {error && <span className={styles.errorMessage}>{error}</span>}
            </div>
        );
    }
);

Input.displayName = 'Input';
