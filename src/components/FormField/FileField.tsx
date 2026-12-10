import { useId, type ChangeEvent, type FC } from 'react';

export interface FileFieldProps {
    label: string;
    accept?: string;
    helperText?: string;
    onFile: (file: File | null) => void;
}

/** Input berkas dengan label, gaya sama dengan FormField. */
export const FileField: FC<FileFieldProps> = ({ label, accept, helperText, onFile }) => {
    const id = useId();
    return (
        <div className="flex w-full flex-col gap-1">
            <label htmlFor={id} className="text-sm font-semibold text-gray-800">
                {label}
            </label>
            <input
                id={id}
                type="file"
                accept={accept}
                onChange={(e: ChangeEvent<HTMLInputElement>) => onFile(e.target.files?.[0] ?? null)}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 file:mr-3 file:rounded-md file:border-0 file:bg-primary-tint file:px-3 file:py-1.5 file:font-semibold file:text-primary"
            />
            {helperText && <p className="text-xs text-gray-500">{helperText}</p>}
        </div>
    );
};
