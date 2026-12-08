import { forwardRef, useId, type TextareaHTMLAttributes } from 'react';

export interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
    label: string;
    error?: string;
}

/** Kolom teks panjang dengan label, gaya sama dengan FormField. */
export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaFieldProps>(
    ({ label, error, required, className = '', id, ...rest }, ref) => {
        const autoId = useId();
        const fieldId = id ?? autoId;
        return (
            <div className="flex w-full flex-col gap-1">
                <label htmlFor={fieldId} className="text-sm font-semibold text-gray-800">
                    {label}
                    {required && <span className="text-danger"> *</span>}
                </label>
                <textarea
                    ref={ref}
                    id={fieldId}
                    required={required}
                    aria-invalid={!!error}
                    rows={3}
                    className={[
                        'rounded-lg border bg-white px-4 py-3 text-sm text-gray-800 outline-none focus:ring-2',
                        'placeholder:text-gray-400 disabled:cursor-not-allowed disabled:text-gray-400',
                        error ? 'border-danger focus:ring-danger-tint' : 'border-gray-200 focus:border-primary focus:ring-primary-tint',
                        className,
                    ].join(' ')}
                    {...rest}
                />
                {error && <p className="text-xs text-danger">{error}</p>}
            </div>
        );
    },
);
TextAreaField.displayName = 'TextAreaField';
