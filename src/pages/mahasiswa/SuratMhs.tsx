import { useState, type FC, type FormEvent } from 'react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FileField } from '../../components/FormField/FileField';
import { FormField } from '../../components/FormField/FormField';
import { SelectField } from '../../components/FormField/SelectField';
import { TextAreaField } from '../../components/FormField/TextAreaField';
import { PageHeader } from '../../components/PageHeader';
import { PermohonanCard } from '../../components/PermohonanCard';
import { hariIni } from '../../lib/schedule';
import { bacaBerkas, pesanError } from '../../services/api';
import { useAppData } from '../../store/useAppData';
import type { BerkasUnggah, JenisSurat } from '../../types';

const TAB: { value: JenisSurat; label: string }[] = [
    { value: 'kemahasiswaan', label: 'Permohonan kegiatan' },
    { value: 'bauk', label: 'Surat BAUK' },
];

/**
 * Permohonan surat sebagai syarat peminjaman: surat Kemahasiswaan (kegiatan),
 * lalu surat BAUK bila meminjam sarana BAA.
 */
export const SuratMhs: FC = () => {
    const { facilities, units, permohonan, suratSaya, submitKegiatan, submitBauk } = useAppData();
    const [tab, setTab] = useState<JenisSurat>('kemahasiswaan');
    const [namaKegiatan, setNamaKegiatan] = useState('');
    const [tanggalKegiatan, setTanggalKegiatan] = useState(hariIni());
    const [deskripsi, setDeskripsi] = useState('');
    const [berkas, setBerkas] = useState<File | null>(null);
    const [facilityId, setFacilityId] = useState('');
    const [suratId, setSuratId] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [sukses, setSukses] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    // Sarana yang mensyaratkan surat BAUK, sesuai data badan di database.
    const badanPerluBauk = units.filter((u) => u.syaratSurat.includes('bauk')).map((u) => u.code);
    const saranaBauk = facilities.filter((f) => badanPerluBauk.includes(f.unit));
    const suratKemahasiswaan = suratSaya.filter((s) => s.jenis === 'kemahasiswaan');
    const daftar = permohonan.filter((p) => p.jenis === tab);

    const kosongkan = () => {
        setNamaKegiatan('');
        setDeskripsi('');
        setBerkas(null);
        setFacilityId('');
        setSuratId('');
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setError(null);
        setSukses(null);
        if (!namaKegiatan.trim() || !deskripsi.trim()) {
            setError('Nama kegiatan dan deskripsi wajib diisi.');
            return;
        }
        if (tab === 'bauk' && (!facilityId || !suratId)) {
            setError('Pilih sarana dan surat Kemahasiswaan terlebih dahulu.');
            return;
        }
        setBusy(true);
        let hasil;
        if (tab === 'kemahasiswaan') {
            let lampiranBerkas: BerkasUnggah | undefined;
            try {
                lampiranBerkas = berkas ? await bacaBerkas(berkas) : undefined;
            } catch (err) {
                setBusy(false);
                setError(pesanError(err));
                return;
            }
            hasil = await submitKegiatan({ namaKegiatan: namaKegiatan.trim(), tanggalKegiatan, deskripsi: deskripsi.trim(), berkas: lampiranBerkas });
        } else {
            hasil = await submitBauk({
                namaKegiatan: namaKegiatan.trim(),
                tanggalKegiatan,
                deskripsi: deskripsi.trim(),
                facilityId,
                suratKemahasiswaanId: Number(suratId),
            });
        }
        setBusy(false);
        if (!hasil.ok) {
            setError(hasil.error);
            return;
        }
        setSukses('Permohonan terkirim. Pantau statusnya di daftar di bawah.');
        kosongkan();
    };

    return (
        <div className="flex flex-col gap-4 px-4 pb-6">
            <PageHeader title="Surat" subtitle="Surat persetujuan sebagai syarat peminjaman" />

            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-lg border border-gray-200 bg-white p-1">
                {TAB.map((t) => (
                    <button
                        key={t.value}
                        type="button"
                        role="tab"
                        aria-selected={tab === t.value}
                        onClick={() => {
                            setTab(t.value);
                            setError(null);
                            setSukses(null);
                        }}
                        className={`h-10 rounded-md text-body font-semibold transition-colors ${
                            tab === t.value ? 'bg-gray-100 text-gray-800' : 'text-gray-500 hover:bg-gray-50'
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            <Card>
                <form onSubmit={submit} noValidate className="flex flex-col gap-4">
                    <h2 className="text-h5 font-semibold">{tab === 'kemahasiswaan' ? 'Ajukan permohonan kegiatan' : 'Ajukan surat BAUK'}</h2>
                    <FormField label="Nama kegiatan" value={namaKegiatan} onChange={(e) => setNamaKegiatan(e.target.value)} required />
                    <FormField label="Tanggal kegiatan" type="date" min={hariIni()} value={tanggalKegiatan} onChange={(e) => setTanggalKegiatan(e.target.value)} required />
                    <TextAreaField label="Deskripsi" value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} required />

                    {tab === 'kemahasiswaan' ? (
                        <FileField
                            label="Berkas pendukung (proposal, pamflet)"
                            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                            helperText="PDF, DOC, DOCX, JPG, atau PNG. Maksimal 5 MB."
                            onFile={setBerkas}
                        />
                    ) : (
                        <>
                            <SelectField label="Sarana yang akan dipinjam" value={facilityId} onChange={(e) => setFacilityId(e.target.value)} required>
                                <option value="">Pilih sarana</option>
                                {saranaBauk.map((f) => (
                                    <option key={f.id} value={f.id}>
                                        {f.name} ({f.unit})
                                    </option>
                                ))}
                            </SelectField>
                            <SelectField
                                label="Surat Kemahasiswaan"
                                value={suratId}
                                onChange={(e) => setSuratId(e.target.value)}
                                required
                                helperText={suratKemahasiswaan.length === 0 ? 'Belum ada surat Kemahasiswaan. Ajukan permohonan kegiatan dulu.' : undefined}
                            >
                                <option value="">Pilih nomor surat</option>
                                {suratKemahasiswaan.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.nomorSurat} · {s.namaKegiatan}
                                    </option>
                                ))}
                            </SelectField>
                        </>
                    )}

                    {error && (
                        <p role="alert" className="rounded-lg bg-danger-tint p-3 text-caption text-danger">
                            {error}
                        </p>
                    )}
                    {sukses && (
                        <p role="status" className="rounded-lg bg-success-tint p-3 text-caption text-success">
                            {sukses}
                        </p>
                    )}
                    <Button type="submit" fullWidth disabled={busy}>
                        Kirim permohonan
                    </Button>
                </form>
            </Card>

            <h2 className="text-h5 font-semibold">Permohonan saya</h2>
            {daftar.length === 0 && <p className="text-body text-gray-500">Belum ada permohonan.</p>}
            {daftar.map((p) => (
                <PermohonanCard key={p.id} permohonan={p} />
            ))}
        </div>
    );
};

