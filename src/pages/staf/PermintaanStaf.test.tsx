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
    stage: 'menunggu',
    diajukanPada: '2026-10-04T08:00:00.000Z',
    lampiran: [],
});

function tampilkanPermintaan() {
    return render(
        <MemoryRouter initialEntries={['/staf/permintaan']}>
            <App />
        </MemoryRouter>,
    );
}

describe('PermintaanStaf', () => {
    beforeEach(() => {
        localStorage.clear();
        pasangFetch({ peminjaman: [buatPeminjaman()] });
        sesiUji('staf');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('menampilkan permintaan menunggu dengan tombol Setuju dan Tolak', async () => {
        tampilkanPermintaan();

        expect(await screen.findByText('Maya Kusuma')).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /Menunggu 1/ })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Setuju' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Tolak' })).toBeInTheDocument();
    });

    it('mengembalikan error 400 jika alasan penolakan kosong', async () => {
        const response = await fetch('/api/peminjaman/501/tolak', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ alasan: '   ' }),
        });

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: 'Alasan penolakan wajib diisi.' });
    });

    it('memindahkan permintaan ke tab Disetujui setelah disetujui', async () => {
        const user = userEvent.setup();
        tampilkanPermintaan();
        await screen.findByText('Maya Kusuma');

        await user.click(screen.getByRole('button', { name: 'Setuju' }));
        expect(await screen.findByText('Tidak ada permintaan.')).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /Menunggu 0/ })).toBeInTheDocument();

        await user.click(screen.getByRole('tab', { name: /Disetujui/ }));
        expect(await screen.findByText('Maya Kusuma')).toBeInTheDocument();
    });

    it('meminta alasan sebelum mengirim penolakan lalu memindahkan permintaan ke tab Ditolak', async () => {
        const user = userEvent.setup();
        tampilkanPermintaan();
        await screen.findByText('Maya Kusuma');

        await user.click(screen.getByRole('button', { name: 'Tolak' }));
        const kirimPenolakan = screen.getByRole('button', { name: 'Kirim penolakan' });
        expect(kirimPenolakan).toBeDisabled();

        await user.type(screen.getByRole('textbox', { name: /Alasan penolakan/ }), 'Jadwal sudah terpakai');
        expect(kirimPenolakan).toBeEnabled();
        await user.click(kirimPenolakan);
        expect(await screen.findByText('Tidak ada permintaan.')).toBeInTheDocument();

        await user.click(screen.getByRole('tab', { name: /Ditolak/ }));
        expect(await screen.findByText('Maya Kusuma')).toBeInTheDocument();
        expect(screen.getByText('Alasan penolakan: Jadwal sudah terpakai')).toBeInTheDocument();
    });
});
