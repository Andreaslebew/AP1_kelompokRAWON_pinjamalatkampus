import type { FC, ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
    Box, Building2, ClipboardList, History, Home, Inbox, LayoutDashboard, LayoutGrid, Undo2, User,
    type LucideIcon,
} from 'lucide-react';
import logoUbhinus from '../../assets/logo-ubhinus.png';
import { useAppData } from '../../store/useAppData';
import { BellButton } from '../BellButton';
import { PhoneFrame } from './PhoneFrame';

interface NavItem {
    to: string;
    label: string;
    icon: LucideIcon;
}

const MAHASISWA_NAV: NavItem[] = [
    { to: '/mahasiswa/beranda', label: 'Beranda', icon: Home },
    { to: '/mahasiswa/katalog', label: 'Katalog', icon: LayoutGrid },
    { to: '/mahasiswa/peminjaman', label: 'Peminjaman', icon: ClipboardList },
    { to: '/mahasiswa/riwayat', label: 'Riwayat', icon: History },
    { to: '/mahasiswa/profil', label: 'Profil', icon: User },
];

const STAF_NAV: NavItem[] = [
    { to: '/staf/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/staf/unit', label: 'Unit', icon: Building2 },
    { to: '/staf/permintaan', label: 'Permintaan', icon: Inbox },
    { to: '/staf/pengembalian', label: 'Pengembalian', icon: Undo2 },
    { to: '/staf/barang', label: 'Barang', icon: Box },
    { to: '/staf/profil', label: 'Profil', icon: User },
];

export const AppLayout: FC<{ children: ReactNode }> = ({ children }) => {
    const { pathname } = useLocation();
    const { notifications, requests } = useAppData();

    if (pathname === '/login') {
        return <>{children}</>;
    }

    const isStaf = pathname.startsWith('/staf');
    const nav = isStaf ? STAF_NAV : MAHASISWA_NAV;
    const notifCount = isStaf
      ? requests.filter((r) => r.stage === 'menunggu').length
      : notifications.filter((n) => !n.read).length;

    return (
        <PhoneFrame>
            <div className="sticky top-0 z-40 flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-2">
            <img
                src={logoUbhinus}
                alt="UBHINUS - Universitas Bhinneka Nusantara d.h STIKI"
                className="h-7 w-auto max-w-[65%] object-contain object-left"
            />
            <BellButton
                to={isStaf ? '/staf/permintaan' : '/mahasiswa/riwayat'}
                count={notifCount}
            />
            </div>

            <main className="flex-1 overflow-y-auto pb-20 pt-2 [scrollbar-width:none] sm:pb-4 [&::-webkit-scrollbar]:hidden">
                {children}
            </main>

            <nav
            aria-label="Navigasi utama"
            className="fixed bottom-0 left-1/2 z-40 flex h-16 w-full -translate-x-1/2 border-t border-gray-200 bg-white px-1 sm:static sm:left-auto sm:translate-x-0 sm:shrink-0" 
            >
            {nav.map((item) => (
                <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                    `relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-primary' : 'text-gray-500 hover:text-gray-800'
                    }`
                }
                >
                {({ isActive }) => (
                    <>
                        <item.icon className="size-5 shrink-0" aria-hidden />
                        <span className="max-w-full truncate">{item.label}</span>
                        {isActive && (
                            <span
                                aria-hidden="true"
                                className="absolute bottom-1 h-0.5 w-8 rounded-full bg-primary"
                            />
                        )}
                    </>
                )}
                </NavLink>
            ))}
            </nav>
        </PhoneFrame>
    );
};