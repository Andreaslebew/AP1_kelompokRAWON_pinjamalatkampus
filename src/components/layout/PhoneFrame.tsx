import type { FC, ReactNode } from 'react';
import { Wifi, Signal, BatteryFull } from 'lucide-react';

interface PhoneFrameProps {
  children: ReactNode;
  className?: string;
}

export const PhoneFrame: FC<PhoneFrameProps> = ({ children, className = 'bg-gray-100' }) => {
  return (
    <div className="min-h-screen bg-gray-200 sm:flex sm:items-center sm:justify-center sm:p-6">
      <div
        className={`relative mx-auto flex min-h-screen w-full max-w-[420px] flex-col overflow-hidden sm:h-[844px] sm:min-h-0 sm:max-h-[calc(100vh-3rem)] sm:rounded-[36px] sm:border-[8px] sm:border-slate-900 sm:shadow-2xl ${className}`}
      >
        {/* Status bar ala ponsel */}
        <div
          aria-hidden="true"
          className="flex shrink-0 items-center justify-between bg-white px-6 pb-1.5 pt-2.5 text-xs font-semibold text-slate-900"
        >
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <Signal className="size-3.5" />
            <Wifi className="size-3.5" />
            <BatteryFull className="size-4" />
          </div>
        </div>

        {children}

        {/* Home indicator bar ala ponsel */}
        <div
          aria-hidden="true"
          className="flex shrink-0 justify-center bg-white pb-2 pt-1.5"
        >
          <div className="h-1 w-32 rounded-full bg-slate-900" />
        </div>
      </div>
    </div>
  );
};
