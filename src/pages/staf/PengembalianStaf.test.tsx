import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import type { PeminjamanDto } from '../../services/mapper';
import { pasangFetch, sesiUji } from '../../test/fakeApi';

const buatPeminjaman = (): PeminjamanDto => ({
    id: 501,
    facilityId: 3,
    requester: 'Maya Kusuma',
    nim: '251-111-099',
    date: '2026-10-04',
    start: '10:00',
    end: '11:00',
    purpose: 'Presentasi kelompok',
    stage: 'dipinjam',
    diajukanPada: '2026-10-04T08:00:00.000Z',
    lampiran: [],
});

function tampilkanPengembalian() {
    return render(
        <MemoryRouter initialEntries={['/staf/pengembalian']}>
            <App />
        </MemoryRouter>,
    );
}

describe('PengembalianStaf', () => {
    beforeEach(() => {
        localStorage.clear();
        pasangFetch({ peminjaman: [buatPeminjaman()] });
        sesiUji('staf');
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('menampilkan status dan lama keterlambatan berdasarkan waktu saat ini', async () => {
        const user = userEvent.setup();
        tampilkanPengembalian();
        await screen.findByRole('heading', { name: 'Pengembalian' });
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 9, 4, 12, 30));
        await user.click(screen.getByRole('button', { name: /Hari ini/ }));

        expect(await screen.findByText(/Maya Kusuma/)).toBeInTheDocument();
        expect(screen.getByText('Terlambat')).toBeInTheDocument();
        expect(screen.getByText('Terlambat 1 jam 30 menit')).toBeInTheDocument();
    });

    it('mengirim pengingat dan menandai peminjaman sebagai dikembalikan dengan kondisi terpilih', async () => {
        const user = userEvent.setup();
        tampilkanPengembalian();
        await screen.findByRole('heading', { name: 'Pengembalian' });
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 9, 4, 12, 30));
        await user.click(screen.getByRole('button', { name: /Hari ini/ }));
        await screen.findByText(/Maya Kusuma/);

        await user.click(screen.getByRole('button', { name: 'Ingatkan' }));
        const tombolTerkirim = await screen.findByRole('button', { name: 'Terkirim' });
        expect(tombolTerkirim).toBeDisabled();
        expect(screen.getByText('Pengingat ditandai terkirim.')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Tandai Dikembalikan' }));
        const dialog = screen.getByRole('alertdialog');
        const kondisi = screen.getByRole('combobox', { name: 'Kondisi sarana' });
        expect(dialog).toBeInTheDocument();
        expect(kondisi).toHaveValue('baik');

        await user.selectOptions(kondisi, 'rusak');
        await user.click(screen.getByRole('button', { name: 'Ya, tandai' }));

        expect(await screen.findByText('Tidak ada barang yang perlu dikembalikan.')).toBeInTheDocument();
        expect(screen.queryByText(/Maya Kusuma/)).not.toBeInTheDocument();

        const panggilanVerifikasi = vi.mocked(globalThis.fetch).mock.calls.find(
            ([input, init]) =>
                String(input).includes('/peminjaman/501/verifikasi-pengembalian') && init?.method === 'POST',
        );
        expect(panggilanVerifikasi).toBeDefined();
        expect(JSON.parse(String(panggilanVerifikasi?.[1]?.body))).toEqual({ kondisi: 'rusak' });
    });

    it('menutup dialog dengan Batal tanpa memanggil API pengembalian', async () => {
        const user = userEvent.setup();
        tampilkanPengembalian();
        await screen.findByRole('heading', { name: 'Pengembalian' });
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 9, 4, 12, 30));
        await user.click(screen.getByRole('button', { name: /Hari ini/ }));
        await screen.findByText(/Maya Kusuma/);

        await user.click(screen.getByRole('button', { name: 'Tandai Dikembalikan' }));
        expect(screen.getByRole('alertdialog')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Batal' }));

        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
        expect(screen.getByText(/Maya Kusuma/)).toBeInTheDocument();
        expect(screen.getByText('Terlambat 1 jam 30 menit')).toBeInTheDocument();
        expect(
            vi.mocked(globalThis.fetch).mock.calls.some(
                ([input, init]) =>
                    String(input).includes('/peminjaman/501/verifikasi-pengembalian') && init?.method === 'POST',
            ),
        ).toBe(false);
    });
});
