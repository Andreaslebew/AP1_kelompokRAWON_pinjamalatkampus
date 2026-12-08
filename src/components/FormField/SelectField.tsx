import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes } from 'react';

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
    label: string;
    children: ReactNode;
    helperText?: string;
}

/** Dropdown dengan label, gaya sama dengan FormField. */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(
    ({ label, required, helperText, className = '', id, children, ...rest }, ref) => {
        const autoId = useId();
        const fieldId = id ?? autoId;
        return (
            <div className="flex w-full flex-col gap-1">
                <label htmlFor={fieldId} className="text-sm font-semibold text-gray-800">
                    {label}
                    {required && <span className="text-danger"> *</span>}
                </label>
                <select
                    ref={ref}
                    id={fieldId}
                    required={required}
                    className={[
                        'h-12 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none',
                        'focus:border-primary focus:ring-2 focus:ring-primary-tint disabled:cursor-not-allowed disabled:text-gray-400',
                        className,
                    ].join(' ')}
                    {...rest}
                >
                    {children}
                </select>
                {helperText && <p className="text-xs text-gray-500">{helperText}</p>}
            </div>
        );
    },
);
SelectField.displayName = 'SelectField';
