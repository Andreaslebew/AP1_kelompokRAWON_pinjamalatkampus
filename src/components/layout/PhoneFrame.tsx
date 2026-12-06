import type { FC, ReactNode } from 'react';

interface PhoneFrameProps {
  children: ReactNode;
  className?: string;
}

export const PhoneFrame: FC<PhoneFrameProps> = ({ children, className = 'bg-gray-100' }) => {
  return (
    <div className="min-h-screen bg-gray-200">
      <div
        className={`relative mx-auto flex min-h-screen w-full max-w-[420px] flex-col shadow-sm ${className}`}
      >
        {children}
      </div>
    </div>
  );
};
