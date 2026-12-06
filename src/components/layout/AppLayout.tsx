import type { FC, ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
    Box, Building2, ClipboardList, History, Home, Inbox, LayoutDashboard, LayoutGrid, LogOut, Undo2, User,
    type LucideIcon,
} from 'lucide-react';
import logoUbhinus from '../../assets/logo-ubhinus.png';
import { clearAuthSession } from '../../utils/auth';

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
];

const STAF_NAV: NavItem[] = [
    { to: '/staf/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/staf/unit', label: 'Unit', icon: Building2 },
    { to: '/staf/permintaan', label: 'Permintaan', icon: Inbox },
    { to: '/staf/pengembalian', label: 'Pengembalian', icon: Undo2 },
    { to: '/staf/barang', label: 'Barang', icon: Box },
];

export const AppLayout: FC<{ children: ReactNode }> = ({ children }) => {
    const { pathname } = useLocation();

    if (pathname === '/login') {
        return <>{children}</>;
    }

    const isStaf = pathname.startsWith('/staf');
    const nav = isStaf ? STAF_NAV : MAHASISWA_NAV;

    return (
        <div className="min-h-screen bg-gray-200">
        <div className="relative mx-auto flex min-h-screen w-full max-w-[420px] flex-col bg-gray-100 shadow-sm">
            <div className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-2.5">
            <img
                src={logoUbhinus}
                alt="UBHINUS - Universitas Bhinneka Nusantara d.h STIKI"
                className="h-7 w-auto object-contain"
            />
            <div className="flex items-center gap-1">
            <Link
                to={isStaf ? '/staf/profil' : '/mahasiswa/profil'}
                aria-label="Halaman profil"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-caption font-medium transition-colors ${
                  pathname.endsWith('/profil')
                    ? 'bg-primary-tint text-primary'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
            >
                <User className="size-4" aria-hidden />
                Profil
            </Link>
            <Link
                to="/login"
                onClick={clearAuthSession}
                aria-label="Keluar ke halaman login"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-caption font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
                <LogOut className="size-4" aria-hidden />
                Keluar
            </Link>
            </div>
            </div>

            <main className="flex-1 pb-24 pt-2">{children}</main>

            <nav
            aria-label="Navigasi utama"
            className="fixed bottom-0 left-1/2 z-40 flex h-16 w-full max-w-[420px] -translate-x-1/2 border-t border-gray-200 bg-white px-2" 
            >
            {nav.map((item) => (
                <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                    `flex flex-1 flex-col items-center justify-center gap-1 rounded-lg text-caption font-medium transition-colors ${
                    isActive ? 'bg-primary-tint text-primary' : 'text-gray-500 hover:text-gray-800'
                    }`
                }
                >
                <item.icon className="size-6" aria-hidden />
                {item.label}
                </NavLink>
            ))}
            </nav>
        </div>
        </div>
    );
};