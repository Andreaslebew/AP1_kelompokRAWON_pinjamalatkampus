import type { FC, ReactNode } from 'react';
import { Wifi, Signal, BatteryFull } from 'lucide-react';

interface PhoneFrameProps {
  children: ReactNode;
  className?: string;
}

export const PhoneFrame: FC<PhoneFrameProps> = ({ children, className = 'bg-gray-100' }) => {
  return (
    <div className="min-h-screen bg-gray-200 sm:flex sm:items-center sm:justify-center sm:p-4">
      <div
        className={`relative mx-auto flex min-h-screen w-full flex-col overflow-hidden sm:aspect-[9/16] sm:h-[min(860px,calc(100vh-2rem))] sm:min-h-0 sm:w-auto sm:max-w-[min(460px,calc(100vw-2rem))] sm:rounded-[36px] sm:border-[10px] sm:border-slate-900 sm:shadow-2xl ${className}`}
      >
        {/* Status bar ala HP (tampil di layar desktop/tablet dalam bingkai HP) */}
        <div
          aria-hidden="true"
          className="hidden shrink-0 items-center justify-between bg-white px-6 pb-1.5 pt-2.5 text-xs font-semibold text-slate-900 sm:flex"
        >
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <Signal className="size-3.5" />
            <Wifi className="size-3.5" />
            <BatteryFull className="size-4" />
          </div>
        </div>

        {children}

        {/* Home indicator bar ala HP */}
        <div
          aria-hidden="true"
          className="hidden shrink-0 justify-center bg-white pb-2 pt-1.5 sm:flex"
        >
          <div className="h-1 w-28 rounded-full bg-slate-900" />
        </div>
      </div>
    </div>
  );
};
