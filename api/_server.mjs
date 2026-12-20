import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createHash, randomBytes, randomInt, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
//#region server/config.ts
const dariRoot = (p) => path.resolve(process.cwd(), p);
const isVercel = Boolean(process.env.VERCEL);
/** Semua pengaturan server dibaca dari environment, dengan nilai bawaan untuk development. */
const config = {
	port: Number(process.env.PORT ?? 3001),
	dbPath: process.env.DB_PATH ?? (isVercel ? path.join(tmpdir(), "pinjam-alat.db") : dariRoot("server/storage/pinjam-alat.db")),
	uploadDir: process.env.UPLOAD_DIR ?? (isVercel ? path.join(tmpdir(), "uploads") : dariRoot("server/storage/uploads")),
	timezone: process.env.APP_TIMEZONE ?? "Asia/Jakarta",
	sessionDays: 7,
	maxUploadBytes: 5242880,
	maxBodyBytes: 8388608
};
//#endregion
//#region server/db/database.ts
function applySchema(db) {
	const localSchema = new URL("./schema.sql", import.meta.url);
	const schemaPath = existsSync(localSchema) ? localSchema : path.resolve(process.cwd(), "server/db/schema.sql");
	db.exec(readFileSync(schemaPath, "utf8"));
}
/** Membuka database (dan membuat skemanya bila belum ada). Pakai ':memory:' untuk pengujian. */
function openDatabase(file) {
	if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
	const db = new DatabaseSync(file);
	db.exec("PRAGMA foreign_keys = ON;");
	if (file !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
	applySchema(db);
	return db;
}
/** Ambil satu baris, atau undefined bila tidak ada. */
function queryOne(db, sql, ...params) {
	return db.prepare(sql).get(...params);
}
function queryAll(db, sql, ...params) {
	return db.prepare(sql).all(...params);
}
/** Jalankan INSERT/UPDATE/DELETE; mengembalikan id baris terakhir dan jumlah baris terdampak. */
function execute(db, sql, ...params) {
	const hasil = db.prepare(sql).run(...params);
	return {
		id: Number(hasil.lastInsertRowid),
		changes: Number(hasil.changes)
	};
}
/** Jalankan beberapa perintah sebagai satu transaksi; rollback otomatis bila ada error. */
function inTransaction(db, fn) {
	db.exec("BEGIN");
	try {
		const hasil = fn();
		db.exec("COMMIT");
		return hasil;
	} catch (error) {
		db.exec("ROLLBACK");
		throw error;
	}
}
/** Placeholder "?, ?, ?" untuk klausa IN. */
const placeholders = (jumlah) => Array(jumlah).fill("?").join(", ");
//#endregion
//#region server/http/errors.ts
/** Error yang diterjemahkan langsung menjadi respons HTTP dengan pesan berbahasa Indonesia. */
var HttpError = class extends Error {
	status;
	constructor(status, message) {
		super(message);
		this.status = status;
	}
};
const badRequest = (pesan) => new HttpError(400, pesan);
const unauthorized = (pesan = "Silakan login terlebih dahulu.") => new HttpError(401, pesan);
const forbidden = (pesan = "Anda tidak memiliki akses untuk aksi ini.") => new HttpError(403, pesan);
const notFound = (pesan = "Data tidak ditemukan.") => new HttpError(404, pesan);
const conflict = (pesan) => new HttpError(409, pesan);
//#endregion
//#region server/http/router.ts
/** Hasil handler berupa berkas (unduhan) alih-alih JSON. */
var FileResponse = class {
	data;
	contentType;
	fileName;
	constructor(data, contentType, fileName) {
		this.data = data;
		this.contentType = contentType;
		this.fileName = fileName;
	}
};
const kompilasi = (path) => {
	const namaParam = [];
	const pola = path.replace(/:([A-Za-z]+)/g, (_, nama) => {
		namaParam.push(nama);
		return "([^/]+)";
	});
	return {
		pola: new RegExp(`^${pola}$`),
		namaParam
	};
};
async function bacaBody(req, batas) {
	const potongan = [];
	let total = 0;
	for await (const bagian of req) {
		total += bagian.length;
		if (total > batas) throw new HttpError(413, "Ukuran data terlalu besar.");
		potongan.push(bagian);
	}
	if (total === 0) {
		const parsed = req.body;
		return parsed === void 0 ? void 0 : parsed;
	}
	try {
		return JSON.parse(Buffer.concat(potongan).toString("utf8"));
	} catch {
		throw badRequest("Format data (JSON) tidak valid.");
	}
}
function createRouter(options) {
	const daftarRute = [];
	const buat = (method) => ((path, akses, handler) => {
		daftarRute.push({
			method,
			...kompilasi(path),
			akses,
			handler
		});
	});
	const periksaAkses = (akses, user) => {
		if (akses === "public") return;
		if (!user) throw unauthorized();
		if (akses === "mahasiswa" && user.role !== "mahasiswa") throw forbidden("Aksi ini khusus mahasiswa.");
		if (akses === "admin" && user.role !== "admin") throw forbidden("Aksi ini khusus admin.");
	};
	const kirim = (res, status, hasil) => {
		if (hasil instanceof FileResponse) {
			res.writeHead(status, {
				"Content-Type": hasil.contentType,
				"Content-Disposition": `attachment; filename="${hasil.fileName}"`,
				"Content-Length": hasil.data.length,
				"Access-Control-Expose-Headers": "Content-Disposition"
			});
			res.end(hasil.data);
			return;
		}
		if (hasil === void 0) {
			res.writeHead(204).end();
			return;
		}
		const json = JSON.stringify(hasil);
		res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
		res.end(json);
	};
	async function tangani(req, res) {
		try {
			const url = new URL(req.url ?? "/", "http://localhost");
			const method = req.method ?? "GET";
			const path = url.pathname.replace(/^\/api/, "") || "/";
			for (const rute of daftarRute) {
				if (rute.method !== method) continue;
				const cocok = rute.pola.exec(path);
				if (!cocok) continue;
				const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1] ?? "";
				const user = token ? options.authenticate(token) : null;
				periksaAkses(rute.akses, user);
				const params = Object.fromEntries(rute.namaParam.map((nama, i) => [nama, decodeURIComponent(cocok[i + 1])]));
				const body = method === "GET" || method === "DELETE" ? void 0 : await bacaBody(req, options.maxBodyBytes);
				const hasil = await rute.handler({
					req,
					params,
					query: url.searchParams,
					body,
					user,
					token
				});
				kirim(res, 200, hasil);
				return;
			}
			throw new HttpError(404, "Endpoint tidak ditemukan.");
		} catch (error) {
			if (error instanceof HttpError) {
				kirim(res, error.status, { error: error.message });
				return;
			}
			console.error(error);
			kirim(res, 500, { error: "Terjadi kesalahan pada server." });
		}
	}
	return {
		get: buat("GET"),
		post: buat("POST"),
		put: buat("PUT"),
		patch: buat("PATCH"),
		delete: buat("DELETE"),
		/** Handler siap pakai untuk http.createServer / pengujian. */
		handler: (req, res) => void tangani(req, res),
		listen(port) {
			return createServer((req, res) => void tangani(req, res)).listen(port);
		}
	};
}
//#endregion
//#region server/lib/validasi.ts
/** Memastikan body request berupa objek JSON. */
function bodyObjek(body) {
	if (typeof body !== "object" || body === null || Array.isArray(body)) throw badRequest("Data yang dikirim tidak valid.");
	return body;
}
/** Teks yang sudah di-trim; string kosong bila bukan teks. */
const teks = (nilai) => typeof nilai === "string" ? nilai.trim() : "";
/** Teks opsional: undefined/kosong menjadi null. */
const teksOpsional = (nilai) => teks(nilai) || null;
function isTanggal(nilai) {
	if (typeof nilai !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(nilai)) return false;
	const [y, m, d] = nilai.split("-").map(Number);
	const tgl = new Date(Date.UTC(y, m - 1, d));
	return tgl.getUTCFullYear() === y && tgl.getUTCMonth() === m - 1 && tgl.getUTCDate() === d;
}
const isJam = (nilai) => typeof nilai === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(nilai);
/** Bilangan bulat dari angka atau teks angka; null bila tidak valid. */
function bilanganBulat(nilai) {
	const angka = typeof nilai === "string" && nilai.trim() !== "" ? Number(nilai) : nilai;
	return typeof angka === "number" && Number.isInteger(angka) ? angka : null;
}
/** Id wajib dari parameter URL. */
function idParam(nilai) {
	const id = bilanganBulat(nilai);
	if (id === null || id <= 0) throw badRequest("Id tidak valid.");
	return id;
}
function pilihan(nilai, daftar) {
	return typeof nilai === "string" && daftar.includes(nilai) ? nilai : null;
}
//#endregion
//#region server/lib/berkas.ts
const FORMAT_DOKUMEN = [
	".pdf",
	".doc",
	".docx",
	".jpg",
	".jpeg",
	".png"
];
const FORMAT_GAMBAR = [
	".jpg",
	".jpeg",
	".png",
	".webp"
];
const MIME = {
	".pdf": "application/pdf",
	".doc": "application/msword",
	".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".png": "image/png",
	".webp": "image/webp"
};
const mimeDari = (nama) => MIME[path.extname(nama).toLowerCase()] ?? "application/octet-stream";
/**
* Penyimpanan berkas unggahan di disk. Klien mengirim berkas sebagai JSON
* { nama, data } dengan `data` berupa base64 (tanpa prefix data URL).
*/
function createBerkasStore(uploadDir, maxBytes) {
	mkdirSync(uploadDir, { recursive: true });
	return {
		/** Mengembalikan null bila pengguna tidak mengunggah berkas. */
		simpan(input, formatDiizinkan) {
			if (input === void 0 || input === null) return null;
			const obj = bodyObjek(input);
			const nama = teks(obj.nama);
			const data = typeof obj.data === "string" ? obj.data : "";
			if (!nama || !data) throw badRequest("Berkas tidak valid.");
			const ekstensi = path.extname(nama).toLowerCase();
			if (!formatDiizinkan.includes(ekstensi)) throw badRequest("Format berkas tidak sesuai.");
			const isi = Buffer.from(data, "base64");
			if (isi.length === 0) throw badRequest("Berkas kosong.");
			if (isi.length > maxBytes) throw badRequest(`Ukuran berkas maksimal ${maxBytes / 1024 / 1024} MB.`);
			const namaFile = `${randomUUID()}${ekstensi}`;
			writeFileSync(path.join(uploadDir, namaFile), isi);
			return {
				nama: path.basename(nama),
				path: namaFile
			};
		},
		baca(namaFile) {
			try {
				return readFileSync(path.join(uploadDir, path.basename(namaFile)));
			} catch {
				throw notFound("Berkas tidak ditemukan.");
			}
		}
	};
}
//#endregion
//#region server/types.ts
const jamSistem = { now: () => /* @__PURE__ */ new Date() };
//#endregion
//#region server/modules/auth/auth.repository.ts
function createAuthRepository(db) {
	return {
		cariByEmail: (email) => queryOne(db, "SELECT * FROM pengguna WHERE lower(email) = lower(?)", email),
		cariById: (id) => queryOne(db, "SELECT * FROM pengguna WHERE id_user = ?", id),
		simpanSesi(tokenHash, idUser, dibuat, kedaluwarsa) {
			execute(db, "INSERT INTO sesi (token_hash, id_user, dibuat_pada, kedaluwarsa_pada) VALUES (?, ?, ?, ?)", tokenHash, idUser, dibuat, kedaluwarsa);
		},
		cariSesi: (tokenHash) => queryOne(db, "SELECT id_user, kedaluwarsa_pada FROM sesi WHERE token_hash = ?", tokenHash),
		hapusSesi(tokenHash) {
			execute(db, "DELETE FROM sesi WHERE token_hash = ?", tokenHash);
		},
		hapusSesiKedaluwarsa(sekarang) {
			execute(db, "DELETE FROM sesi WHERE kedaluwarsa_pada < ?", sekarang);
		}
	};
}
//#endregion
//#region server/modules/auth/auth.routes.ts
function authRoutes(r, service) {
	r.post("/auth/login", "public", ({ body }) => service.login(body));
	r.post("/auth/logout", "user", ({ token }) => service.logout(token));
	r.get("/auth/me", "user", ({ user }) => user);
}
//#endregion
//#region server/lib/password.ts
/** Format tersimpan: scrypt$<salt>$<hash> (hex). */
function hashPassword(plain) {
	const salt = randomBytes(16).toString("hex");
	return `scrypt$${salt}$${scryptSync(plain, salt, 64).toString("hex")}`;
}
function verifyPassword(plain, tersimpan) {
	const [skema, salt, hash] = tersimpan.split("$");
	if (skema !== "scrypt" || !salt || !hash) return false;
	const kandidat = scryptSync(plain, salt, 64);
	const asli = Buffer.from(hash, "hex");
	return kandidat.length === asli.length && timingSafeEqual(kandidat, asli);
}
//#endregion
//#region server/modules/auth/auth.service.ts
const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const toPengguna = (r) => ({
	id: r.id_user,
	name: r.nama,
	email: r.email,
	role: r.peran,
	...r.nim && { nim: r.nim },
	...r.program_studi && { programStudi: r.program_studi },
	...r.no_hp && { noHp: r.no_hp },
	...r.unit_kerja && { unit: r.unit_kerja }
});
function createAuthService(repo, jam, sessionDays) {
	return {
		/** User.login() */
		login(body) {
			const data = bodyObjek(body);
			const email = teks(data.email);
			const password = typeof data.password === "string" ? data.password : "";
			if (!email || !password) throw badRequest("Email dan password wajib diisi.");
			const row = repo.cariByEmail(email);
			if (!row || !verifyPassword(password, row.password_hash)) throw unauthorized("Email atau password salah.");
			const sekarang = jam.now();
			const token = randomBytes(32).toString("hex");
			const kedaluwarsa = new Date(sekarang.getTime() + sessionDays * 864e5);
			repo.hapusSesiKedaluwarsa(sekarang.toISOString());
			repo.simpanSesi(hashToken(token), row.id_user, sekarang.toISOString(), kedaluwarsa.toISOString());
			return {
				token,
				user: toPengguna(row)
			};
		},
		/** User.logout() */
		logout(token) {
			repo.hapusSesi(hashToken(token));
		},
		/** Dipakai router untuk mengubah token menjadi pengguna. */
		authenticate(token) {
			const sesi = repo.cariSesi(hashToken(token));
			if (!sesi || sesi.kedaluwarsa_pada < jam.now().toISOString()) return null;
			const row = repo.cariById(sesi.id_user);
			return row ? toPengguna(row) : null;
		}
	};
}
//#endregion
//#region server/modules/kerusakan/kerusakan.repository.ts
const SELECT$1 = `
  SELECT l.*, s.nama_sarana, s.unit_kode, m.nama AS nama_mahasiswa, m.nim
  FROM laporan_kerusakan l
  JOIN sarana s ON s.id_sarana = l.id_sarana
  JOIN pengguna m ON m.id_user = l.id_mahasiswa`;
function createKerusakanRepository(db) {
	return {
		simpan(d) {
			return execute(db, `INSERT INTO laporan_kerusakan (id_peminjaman, id_sarana, id_mahasiswa, deskripsi, foto_nama, foto_path, dibuat_pada)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, d.idPeminjaman, d.idSarana, d.idMahasiswa, d.deskripsi, d.fotoNama, d.fotoPath, d.waktu).id;
		},
		cari: (id) => queryOne(db, `${SELECT$1} WHERE l.id_laporan = ?`, id),
		daftarUnit: (unit) => queryAll(db, `${SELECT$1} WHERE s.unit_kode = ? ORDER BY l.status = 'ditangani', l.dibuat_pada DESC, l.id_laporan DESC`, unit),
		tandaiDitangani(id) {
			execute(db, "UPDATE laporan_kerusakan SET status = 'ditangani' WHERE id_laporan = ?", id);
		}
	};
}
//#endregion
//#region server/modules/kerusakan/kerusakan.routes.ts
function kerusakanRoutes(r, service) {
	r.post("/peminjaman/:id/laporan-kerusakan", "mahasiswa", ({ user, params, body }) => service.lapor(user, idParam(params.id), body));
	r.get("/laporan-kerusakan", "admin", ({ user }) => service.daftar(user));
	r.post("/laporan-kerusakan/:id/tangani", "admin", ({ user, params }) => service.tangani(user, idParam(params.id)));
	r.get("/laporan-kerusakan/:id/foto", "admin", ({ user, params }) => service.foto(user, idParam(params.id)));
}
//#endregion
//#region server/modules/kerusakan/kerusakan.service.ts
const toDto$1 = (r) => ({
	id: r.id_laporan,
	facilityId: r.id_sarana,
	facilityName: r.nama_sarana,
	unit: r.unit_kode,
	requester: r.nama_mahasiswa,
	nim: r.nim,
	deskripsi: r.deskripsi,
	fotoNama: r.foto_nama ?? void 0,
	status: r.status,
	dibuatPada: r.dibuat_pada
});
function createKerusakanService({ repo, akses, notifier, berkas, jam }) {
	const ambil = (id) => {
		const row = repo.cari(id);
		if (!row) throw notFound("Laporan tidak ditemukan.");
		return row;
	};
	return {
		/** UC10 - Melaporkan kerusakan sarana. */
		lapor(mahasiswa, idPeminjaman, body) {
			const peminjaman = akses.milikMahasiswa(mahasiswa, idPeminjaman);
			if (peminjaman.status !== "dipinjam" && peminjaman.status !== "dikembalikan") throw conflict("Laporan hanya untuk peminjaman yang dikonfirmasi atau sudah selesai.");
			const obj = bodyObjek(body);
			const deskripsi = teks(obj.deskripsi);
			if (!deskripsi) throw badRequest("Deskripsi kerusakan wajib diisi.");
			const foto = berkas.simpan(obj.foto, FORMAT_GAMBAR);
			const id = repo.simpan({
				idPeminjaman,
				idSarana: peminjaman.id_sarana,
				idMahasiswa: mahasiswa.id,
				deskripsi,
				fotoNama: foto?.nama ?? null,
				fotoPath: foto?.path ?? null,
				waktu: jam.now().toISOString()
			});
			notifier.kirimKeUnit(peminjaman.unit_kode, "Laporan kerusakan", `${peminjaman.nama_sarana}: ${deskripsi}`);
			return toDto$1(ambil(id));
		},
		daftar: (admin) => admin.unit ? repo.daftarUnit(admin.unit).map(toDto$1) : [],
		tangani(admin, id) {
			if (ambil(id).unit_kode !== admin.unit) throw forbidden("Laporan ini bukan untuk badan Anda.");
			repo.tandaiDitangani(id);
			return toDto$1(ambil(id));
		},
		foto(admin, id) {
			const row = ambil(id);
			if (row.unit_kode !== admin.unit) throw forbidden();
			if (!row.foto_path || !row.foto_nama) throw notFound("Laporan ini tidak memiliki foto.");
			return new FileResponse(berkas.baca(row.foto_path), mimeDari(row.foto_nama), row.foto_nama);
		}
	};
}
//#endregion
//#region server/modules/laporan/laporan.repository.ts
function createLaporanRepository(db) {
	return { 
	/** Rekap peminjaman per badan pengelola sarana, opsional dibatasi rentang tanggal pinjam. */
rekapPerUnit(dari, sampai) {
		return queryAll(db, `SELECT u.kode AS unit,
                COUNT(p.id_peminjaman) AS total,
                COALESCE(SUM(p.status = 'menunggu'), 0) AS menunggu,
                COALESCE(SUM(p.status = 'dipinjam'), 0) AS dipinjam,
                COALESCE(SUM(p.status = 'dikembalikan'), 0) AS dikembalikan,
                COALESCE(SUM(p.status = 'ditolak'), 0) AS ditolak,
                COALESCE(SUM(p.status = 'dibatalkan'), 0) AS dibatalkan,
                (SELECT COUNT(*) FROM laporan_kerusakan k JOIN sarana sk ON sk.id_sarana = k.id_sarana
                 WHERE sk.unit_kode = u.kode) AS kerusakan
         FROM unit u
         LEFT JOIN sarana s ON s.unit_kode = u.kode
         LEFT JOIN peminjaman p ON p.id_sarana = s.id_sarana
              AND (? IS NULL OR p.tanggal_pinjam >= ?) AND (? IS NULL OR p.tanggal_pinjam <= ?)
         WHERE u.kelola_sarana = 1
         GROUP BY u.kode
         ORDER BY u.rowid`, dari, dari, sampai, sampai);
	} };
}
//#endregion
//#region server/modules/laporan/laporan.routes.ts
/** Use case "Melihat laporan peminjaman per badan" (admin badan pengelola sarana). */
function laporanRoutes(r, repo, unitRepo) {
	r.get("/laporan/peminjaman", "admin", ({ user, query }) => {
		if (!user.unit || !unitRepo.cari(user.unit)?.kelolaSarana) throw forbidden("Laporan hanya untuk badan pengelola sarana.");
		const dari = query.get("dari") || null;
		const sampai = query.get("sampai") || null;
		if (dari && !isTanggal(dari) || sampai && !isTanggal(sampai)) throw badRequest("Rentang tanggal tidak valid.");
		return repo.rekapPerUnit(dari, sampai);
	});
}
//#endregion
//#region server/modules/notifikasi/notifikasi.repository.ts
function createNotifikasiRepository(db) {
	return {
		simpan(idUser, judul, isi, waktu) {
			execute(db, "INSERT INTO notifikasi (id_user, judul, isi, dibuat_pada) VALUES (?, ?, ?, ?)", idUser, judul, isi, waktu);
		},
		daftar(idUser, batas = 50) {
			return queryAll(db, "SELECT * FROM notifikasi WHERE id_user = ? ORDER BY dibuat_pada DESC, id_notifikasi DESC LIMIT ?", idUser, batas);
		},
		tandaiSemuaDibaca(idUser) {
			execute(db, "UPDATE notifikasi SET sudah_dibaca = 1 WHERE id_user = ?", idUser);
		},
		idAdminUnit(unitKode) {
			return queryAll(db, "SELECT id_user FROM pengguna WHERE peran = 'admin' AND unit_kerja = ?", unitKode).map((r) => r.id_user);
		}
	};
}
//#endregion
//#region server/modules/notifikasi/notifikasi.routes.ts
function notifikasiRoutes(r, service) {
	r.get("/notifikasi", "user", ({ user }) => service.daftar(user.id));
	r.post("/notifikasi/baca-semua", "user", ({ user }) => service.bacaSemua(user.id));
}
//#endregion
//#region server/modules/notifikasi/notifikasi.service.ts
const toDto = (r) => ({
	id: r.id_notifikasi,
	title: r.judul,
	body: r.isi,
	createdAt: r.dibuat_pada,
	read: r.sudah_dibaca === 1
});
/**
* Pengirim notifikasi dalam aplikasi. Modul lain cukup memanggil `kirim`/`kirimKeUnit`;
* bila nanti ingin menambah pengiriman email, cukup tambahkan di sini.
*/
function createNotifier(repo, jam) {
	const kirim = (idUser, judul, isi) => repo.simpan(idUser, judul, isi, jam.now().toISOString());
	return {
		kirim,
		kirimKeUnit(unitKode, judul, isi) {
			for (const id of repo.idAdminUnit(unitKode)) kirim(id, judul, isi);
		}
	};
}
function createNotifikasiService(repo) {
	return {
		daftar: (idUser) => repo.daftar(idUser).map(toDto),
		bacaSemua: (idUser) => repo.tandaiSemuaDibaca(idUser)
	};
}
//#endregion
//#region server/modules/peminjaman/peminjaman.repository.ts
const SELECT = `
  SELECT p.*, m.nama AS nama_mahasiswa, m.nim, s.nama_sarana, s.unit_kode
  FROM peminjaman p
  JOIN pengguna m ON m.id_user = p.id_mahasiswa
  JOIN sarana s ON s.id_sarana = p.id_sarana`;
function createPeminjamanRepository(db) {
	return {
		simpan: (d) => execute(db, `INSERT INTO peminjaman (id_mahasiswa, id_sarana, nama_kegiatan, tanggal_pengajuan, tanggal_pinjam, jam_mulai, jam_selesai)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, d.idMahasiswa, d.idSarana, d.namaKegiatan, d.waktuPengajuan, d.tanggal, d.mulai, d.selesai).id,
		cari: (id) => queryOne(db, `${SELECT} WHERE p.id_peminjaman = ?`, id),
		/** Mahasiswa: miliknya sendiri. Admin: semua peminjaman sarana milik unitnya. */
		daftar(filter) {
			const kondisi = filter.idMahasiswa ? "p.id_mahasiswa = ?" : "s.unit_kode = ?";
			return queryAll(db, `${SELECT} WHERE ${kondisi} ORDER BY p.tanggal_pinjam DESC, p.jam_mulai DESC, p.id_peminjaman DESC`, filter.idMahasiswa ?? filter.unit ?? "");
		},
		/** Peminjaman.ubahStatus() */
		ubahStatus(id, status, catatan, idAdmin, waktu) {
			execute(db, "UPDATE peminjaman SET status = ?, catatan = ?, id_admin = ?, tanggal_keputusan = ? WHERE id_peminjaman = ?", status, catatan, idAdmin, waktu, id);
		},
		simpanPenyerahan(d) {
			execute(db, `INSERT INTO penyerahan (id_peminjaman, tanggal_penyerahan, kunci_ruangan, atk, keterangan, id_admin)
         VALUES (?, ?, ?, ?, ?, ?)`, d.idPeminjaman, d.tanggal, d.kunci, d.atk, d.keterangan, d.idAdmin);
		},
		penyerahanByIds(ids) {
			if (!ids.length) return [];
			return queryAll(db, `SELECT * FROM penyerahan WHERE id_peminjaman IN (${placeholders(ids.length)})`, ...ids);
		}
	};
}
//#endregion
//#region server/modules/peminjaman/peminjaman.routes.ts
function peminjamanRoutes(r, peminjaman, pengembalian) {
	r.get("/peminjaman", "user", ({ user }) => peminjaman.daftar(user));
	r.post("/peminjaman", "mahasiswa", ({ user, body }) => peminjaman.ajukan(user, body));
	r.post("/peminjaman/:id/batalkan", "mahasiswa", ({ user, params }) => peminjaman.batalkan(user, idParam(params.id)));
	r.post("/peminjaman/:id/setujui", "admin", ({ user, params }) => peminjaman.setujui(user, idParam(params.id)));
	r.post("/peminjaman/:id/tolak", "admin", ({ user, params, body }) => peminjaman.tolak(user, idParam(params.id), body));
	r.post("/peminjaman/:id/penyerahan", "admin", ({ user, params, body }) => peminjaman.serahkanKunci(user, idParam(params.id), body));
	r.post("/peminjaman/:id/pengingat", "admin", ({ user, params }) => peminjaman.ingatkan(user, idParam(params.id)));
	r.post("/peminjaman/:id/pengembalian", "mahasiswa", ({ user, params, body }) => pengembalian.ajukan(user, idParam(params.id), body));
	r.post("/peminjaman/:id/verifikasi-pengembalian", "admin", ({ user, params, body }) => pengembalian.verifikasi(user, idParam(params.id), body));
}
//#endregion
//#region server/lib/waktu.ts
/** Utilitas tanggal/jam. Tanggal & jam peminjaman disimpan sebagai teks lokal (yyyy-mm-dd, HH:mm). */
const BULAN_PENDEK = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"Mei",
	"Jun",
	"Jul",
	"Agu",
	"Sep",
	"Okt",
	"Nov",
	"Des"
];
const BULAN_ROMAWI = [
	"I",
	"II",
	"III",
	"IV",
	"V",
	"VI",
	"VII",
	"VIII",
	"IX",
	"X",
	"XI",
	"XII"
];
function waktuLokal(date, timeZone) {
	const bagian = new Intl.DateTimeFormat("en-CA", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23"
	}).formatToParts(date);
	const ambil = (tipe) => bagian.find((b) => b.type === tipe)?.value ?? "";
	const tanggal = `${ambil("year")}-${ambil("month")}-${ambil("day")}`;
	const jam = `${ambil("hour")}:${ambil("minute")}`;
	return {
		tanggal,
		jam,
		gabungan: `${tanggal} ${jam}`
	};
}
/** Tambah (atau kurangi) hari pada tanggal yyyy-mm-dd. */
function tambahHari(tanggal, jumlah) {
	const [y, m, d] = tanggal.split("-").map(Number);
	return new Date(Date.UTC(y, m - 1, d + jumlah)).toISOString().slice(0, 10);
}
/** "2026-10-04" -> "4 Okt" (sama dengan tampilan di frontend). */
function tanggalSingkat(tanggal) {
	const [, m, d] = tanggal.split("-").map(Number);
	return `${d} ${BULAN_PENDEK[m - 1]}`;
}
const rentangJam = (mulai, selesai) => `${mulai.replace(":", ".")}–${selesai.replace(":", ".")}`;
const bulanRomawi = (tanggal) => BULAN_ROMAWI[Number(tanggal.slice(5, 7)) - 1];
/** Format "4 Oktober 2026" untuk dokumen surat. */
function tanggalPanjang(tanggal) {
	const BULAN = [
		"Januari",
		"Februari",
		"Maret",
		"April",
		"Mei",
		"Juni",
		"Juli",
		"Agustus",
		"September",
		"Oktober",
		"November",
		"Desember"
	];
	const [y, m, d] = tanggal.split("-").map(Number);
	return `${d} ${BULAN[m - 1]} ${y}`;
}
//#endregion
//#region server/modules/sarana/sarana.service.ts
/** Kunci ikon yang dikenali antarmuka (lihat FacilityIcon.tsx). */
const IKON = [
	"monitor",
	"projector",
	"camera",
	"palette",
	"dumbbell",
	"door"
];
const JENIS$1 = ["elektronik", "inventaris"];
/** Status yang boleh diatur admin; "dipinjam" dihitung otomatis dari peminjaman. */
const STATUS_ADMIN = [
	"tersedia",
	"perawatan",
	"rusak",
	"hilang"
];
const ALASAN_TIDAK_BISA = {
	perawatan: "Fasilitas sedang dalam perawatan dan belum bisa dipinjam.",
	rusak: "Fasilitas dalam kondisi rusak dan belum bisa dipinjam.",
	hilang: "Fasilitas berstatus hilang dan tidak bisa dipinjam."
};
/** Pesan alasan sarana tidak dapat dipinjam, atau null bila boleh dipinjam. */
const alasanTidakBisaDipinjam = (status) => ALASAN_TIDAK_BISA[status] ?? null;
function createSaranaService({ repo, unitRepo, jam, timezone }) {
	const sekarang = () => waktuLokal(jam.now(), timezone);
	const toDto = (row, berjalan) => {
		const aktif = berjalan.get(row.id_sarana);
		const dipinjam = row.status_ketersediaan === "tersedia" && aktif;
		return {
			id: row.id_sarana,
			name: row.nama_sarana,
			unit: row.unit_kode,
			icon: row.ikon,
			location: row.lokasi,
			status: dipinjam ? "dipinjam" : row.status_ketersediaan,
			jenis: row.jenis_sarana,
			kondisi: row.kondisi,
			deskripsi: row.deskripsi ?? void 0,
			merk: row.merk ?? void 0,
			spesifikasi: row.spesifikasi ?? void 0,
			jumlahStok: row.jumlah_stok ?? void 0,
			estimasiKembali: dipinjam && aktif ? {
				date: aktif.tanggal,
				end: aktif.selesai
			} : void 0
		};
	};
	const ambil = (id) => {
		const row = repo.cari(id);
		if (!row) throw notFound("Fasilitas tidak ditemukan.");
		return row;
	};
	/** Admin hanya boleh mengelola sarana milik badannya sendiri. */
	const ambilMilikAdmin = (admin, id) => {
		const row = ambil(id);
		if (row.unit_kode !== admin.unit) throw forbidden("Sarana ini bukan milik badan Anda.");
		return row;
	};
	const unitPengelola = (admin) => {
		if (!admin.unit || !unitRepo.cari(admin.unit)?.kelolaSarana) throw forbidden("Badan Anda tidak mengelola sarana.");
		return admin.unit;
	};
	function validasiData(body) {
		const obj = bodyObjek(body);
		const nama = teks(obj.name);
		const lokasi = teks(obj.location);
		if (!nama) throw badRequest("Nama sarana wajib diisi.");
		if (!lokasi) throw badRequest("Lokasi wajib diisi.");
		const jenis = pilihan(obj.jenis, JENIS$1);
		if (!jenis) throw badRequest("Jenis sarana tidak valid.");
		const ikon = pilihan(obj.icon, IKON);
		if (!ikon) throw badRequest("Ikon tidak valid.");
		let jumlahStok = null;
		if (jenis === "inventaris") {
			jumlahStok = obj.jumlahStok === void 0 || obj.jumlahStok === "" ? 1 : bilanganBulat(obj.jumlahStok);
			if (jumlahStok === null || jumlahStok < 0) throw badRequest("Jumlah stok tidak valid.");
		}
		return {
			nama,
			jenis,
			ikon,
			lokasi,
			kondisi: teks(obj.kondisi) || "baik",
			deskripsi: teksOpsional(obj.deskripsi),
			merk: jenis === "elektronik" ? teksOpsional(obj.merk) : null,
			spesifikasi: jenis === "elektronik" ? teksOpsional(obj.spesifikasi) : null,
			jumlahStok
		};
	}
	/** Mahasiswa.lihatDetailSarana() */
	const detail = (id) => toDto(ambil(id), repo.peminjamanBerjalan(sekarang().gabungan));
	/** Jadwal publik (tanpa data pribadi): peminjaman aktif + periode tutup. */
	const jadwal = (id) => {
		ambil(id);
		const peminjaman = repo.jadwalPeminjaman(id).map((r) => ({
			id: r.id_peminjaman,
			date: r.tanggal_pinjam,
			start: r.jam_mulai,
			end: r.jam_selesai,
			stage: r.status
		}));
		const tutup = repo.daftarTutup(id).map((r) => ({
			id: r.id_jadwal_tutup,
			date: r.tanggal,
			start: r.jam_mulai,
			end: r.jam_selesai,
			stage: "tutup",
			alasan: r.alasan
		}));
		return [...peminjaman, ...tutup].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
	};
	return {
		/** Mahasiswa.lihatKatalog() / cariDanFilterSarana() */
		daftar() {
			const berjalan = repo.peminjamanBerjalan(sekarang().gabungan);
			return repo.daftar().map((row) => toDto(row, berjalan));
		},
		/** Mahasiswa.lihatDetailSarana() */
		detail,
		/** Jadwal publik (tanpa data pribadi): peminjaman aktif + periode tutup. */
		jadwal,
		tambah(admin, body) {
			const id = repo.tambah(unitPengelola(admin), validasiData(body));
			return detail(id);
		},
		ubah(admin, id, body) {
			ambilMilikAdmin(admin, id);
			repo.ubah(id, validasiData(body));
			return detail(id);
		},
		ubahStatus(admin, id, body) {
			ambilMilikAdmin(admin, id);
			const status = pilihan(bodyObjek(body).status, STATUS_ADMIN);
			if (!status) throw badRequest("Status tidak valid. \"Dipinjam\" ditentukan otomatis dari peminjaman.");
			repo.ubahStatus(id, status);
			return detail(id);
		},
		hapus(admin, id) {
			ambilMilikAdmin(admin, id);
			if (repo.jumlahPeminjamanAktif(id) > 0) throw conflict("Objek tidak dapat dihapus karena masih memiliki peminjaman aktif.");
			repo.hapusLunak(id, jam.now().toISOString());
		},
		/** Mengatur jadwal ketersediaan: menutup sarana pada rentang waktu tertentu. */
		tambahJadwalTutup(admin, idSarana, body) {
			ambilMilikAdmin(admin, idSarana);
			const obj = bodyObjek(body);
			const alasan = teks(obj.alasan);
			if (!isTanggal(obj.date)) throw badRequest("Tanggal tidak valid.");
			if (!isJam(obj.start) || !isJam(obj.end)) throw badRequest("Jam mulai dan jam selesai wajib diisi.");
			if (obj.end <= obj.start) throw badRequest("Jam selesai harus setelah jam mulai.");
			if (!alasan) throw badRequest("Alasan penutupan wajib diisi.");
			if (repo.adaBentrok(idSarana, obj.date, obj.start, obj.end)) throw conflict("Sudah ada peminjaman pada rentang waktu tersebut.");
			repo.tambahTutup(idSarana, obj.date, obj.start, obj.end, alasan, admin.id, jam.now().toISOString());
			return jadwal(idSarana);
		},
		hapusJadwalTutup(admin, idSarana, idTutup) {
			ambilMilikAdmin(admin, idSarana);
			const tutup = repo.cariTutup(idTutup);
			if (!tutup || tutup.id_sarana !== idSarana) throw notFound("Jadwal tutup tidak ditemukan.");
			repo.hapusTutup(idTutup);
			return jadwal(idSarana);
		}
	};
}
//#endregion
//#region server/modules/surat/surat.repository.ts
const toLampiranDto = (r) => ({
	id: r.id_lampiran,
	suratId: r.id_surat,
	jenis: r.jenis,
	nomorSurat: r.nomor_surat,
	status: r.status_verifikasi,
	catatan: r.catatan ?? void 0
});
const SELECT_PERMOHONAN = `
  SELECT p.*, m.nama AS nama_mahasiswa, m.nim, s.nama_sarana
  FROM permohonan_surat p
  JOIN pengguna m ON m.id_user = p.id_mahasiswa
  LEFT JOIN sarana s ON s.id_sarana = p.id_sarana`;
const SELECT_SURAT = `
  SELECT t.*, p.id_mahasiswa, m.nama AS nama_mahasiswa, m.nim, p.nama_kegiatan, p.tanggal_kegiatan,
         p.deskripsi, s.nama_sarana, a.nama AS nama_penerbit, a.unit_kerja AS unit_penerbit
  FROM surat_persetujuan t
  JOIN permohonan_surat p ON p.id_permohonan = t.id_permohonan
  JOIN pengguna m ON m.id_user = p.id_mahasiswa
  JOIN pengguna a ON a.id_user = t.id_penerbit
  LEFT JOIN sarana s ON s.id_sarana = p.id_sarana`;
const SELECT_LAMPIRAN = `
  SELECT l.id_lampiran, l.id_surat, t.jenis, t.nomor_surat, l.status_verifikasi, l.catatan,
         l.id_peminjaman, l.id_permohonan
  FROM lampiran_surat l JOIN surat_persetujuan t ON t.id_surat = l.id_surat`;
function createSuratRepository(db) {
	return {
		simpanPermohonan: (d) => execute(db, `INSERT INTO permohonan_surat
           (jenis, id_mahasiswa, nama_kegiatan, tanggal_kegiatan, deskripsi, id_sarana, berkas_nama, berkas_path, tanggal_pengajuan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, d.jenis, d.idMahasiswa, d.namaKegiatan, d.tanggalKegiatan, d.deskripsi, d.idSarana, d.berkasNama, d.berkasPath, d.waktu).id,
		cariPermohonan: (id) => queryOne(db, `${SELECT_PERMOHONAN} WHERE p.id_permohonan = ?`, id),
		daftarPermohonan(filter) {
			const kondisi = [];
			const params = [];
			if (filter.idMahasiswa) {
				kondisi.push("p.id_mahasiswa = ?");
				params.push(filter.idMahasiswa);
			}
			if (filter.jenis) {
				kondisi.push("p.jenis = ?");
				params.push(filter.jenis);
			}
			const where = kondisi.length ? `WHERE ${kondisi.join(" AND ")}` : "";
			return queryAll(db, `${SELECT_PERMOHONAN} ${where} ORDER BY p.tanggal_pengajuan DESC, p.id_permohonan DESC`, ...params);
		},
		putuskanPermohonan(id, status, catatan, idAdmin, waktu) {
			execute(db, "UPDATE permohonan_surat SET status = ?, catatan = ?, id_admin = ?, tanggal_persetujuan = ? WHERE id_permohonan = ?", status, catatan, idAdmin, waktu, id);
		},
		cariSurat: (id) => queryOne(db, `${SELECT_SURAT} WHERE t.id_surat = ?`, id),
		suratByPermohonan(ids) {
			if (!ids.length) return [];
			return queryAll(db, `${SELECT_SURAT} WHERE t.id_permohonan IN (${placeholders(ids.length)})`, ...ids);
		},
		daftarSuratMahasiswa(idMahasiswa, jenis) {
			return queryAll(db, `${SELECT_SURAT} WHERE p.id_mahasiswa = ? ${jenis ? "AND t.jenis = ?" : ""} ORDER BY t.tanggal_terbit DESC, t.id_surat DESC`, ...jenis ? [idMahasiswa, jenis] : [idMahasiswa]);
		},
		jumlahSuratTahun: (jenis, tahun) => queryOne(db, "SELECT COUNT(*) AS n FROM surat_persetujuan WHERE jenis = ? AND substr(tanggal_terbit, 1, 4) = ?", jenis, tahun)?.n ?? 0,
		kodeSudahAda: (kode) => !!queryOne(db, "SELECT 1 FROM surat_persetujuan WHERE kode_verifikasi = ?", kode),
		simpanSurat(d) {
			return execute(db, `INSERT INTO surat_persetujuan (jenis, id_permohonan, nomor_surat, kode_verifikasi, tanggal_terbit, file_surat, id_penerbit)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, d.jenis, d.idPermohonan, d.nomor, d.kode, d.tanggal, d.file, d.idPenerbit).id;
		},
		simpanLampiran(idSurat, ref) {
			execute(db, "INSERT INTO lampiran_surat (id_surat, id_peminjaman, id_permohonan) VALUES (?, ?, ?)", idSurat, ref.idPeminjaman ?? null, ref.idPermohonan ?? null);
		},
		lampiranPeminjaman(ids) {
			if (!ids.length) return [];
			return queryAll(db, `${SELECT_LAMPIRAN} WHERE l.id_peminjaman IN (${placeholders(ids.length)}) ORDER BY t.jenis`, ...ids);
		},
		lampiranPermohonan(ids) {
			if (!ids.length) return [];
			return queryAll(db, `${SELECT_LAMPIRAN} WHERE l.id_permohonan IN (${placeholders(ids.length)}) ORDER BY t.jenis`, ...ids);
		},
		cariLampiran: (id) => queryOne(db, `${SELECT_LAMPIRAN} WHERE l.id_lampiran = ?`, id),
		/** Unit pemilik sarana pada peminjaman yang memuat lampiran ini (null bila lampiran milik permohonan). */
		unitPeminjamanLampiran: (idPeminjaman) => queryOne(db, "SELECT s.unit_kode FROM peminjaman p JOIN sarana s ON s.id_sarana = p.id_sarana WHERE p.id_peminjaman = ?", idPeminjaman)?.unit_kode,
		jenisPermohonan: (idPermohonan) => queryOne(db, "SELECT jenis FROM permohonan_surat WHERE id_permohonan = ?", idPermohonan)?.jenis,
		pemilikLampiran: (id) => queryOne(db, `SELECT COALESCE(p.id_mahasiswa, ps.id_mahasiswa) AS id_mahasiswa
         FROM lampiran_surat l
         LEFT JOIN peminjaman p ON p.id_peminjaman = l.id_peminjaman
         LEFT JOIN permohonan_surat ps ON ps.id_permohonan = l.id_permohonan
         WHERE l.id_lampiran = ?`, id)?.id_mahasiswa,
		setVerifikasi(id, status, catatan, idAdmin, waktu) {
			execute(db, "UPDATE lampiran_surat SET status_verifikasi = ?, catatan = ?, id_verifikator = ?, tanggal_verifikasi = ? WHERE id_lampiran = ?", status, catatan, idAdmin, waktu, id);
		}
	};
}
//#endregion
//#region server/modules/peminjaman/peminjaman.service.ts
const NAMA_JENIS$1 = {
	kemahasiswaan: "Kemahasiswaan",
	bauk: "BAUK"
};
/** Pengambilan & pemeriksaan hak akses peminjaman, dipakai bersama oleh layanan peminjaman dan pengembalian. */
function createPeminjamanAkses(repo) {
	const ambil = (id) => {
		const row = repo.cari(id);
		if (!row) throw notFound("Peminjaman tidak ditemukan.");
		return row;
	};
	return {
		ambil,
		milikMahasiswa(mahasiswa, id) {
			const row = ambil(id);
			if (row.id_mahasiswa !== mahasiswa.id) throw forbidden("Peminjaman ini bukan milik Anda.");
			return row;
		},
		untukAdmin(admin, id) {
			const row = ambil(id);
			if (row.unit_kode !== admin.unit) throw forbidden("Pengajuan ini bukan untuk badan Anda.");
			return row;
		}
	};
}
function createPeminjamanService(deps) {
	const { db, repo, pengembalianRepo, saranaRepo, suratRepo, unitRepo, notifier, jam, timezone, akses } = deps;
	const sekarang = () => waktuLokal(jam.now(), timezone);
	const ringkasan = (r) => `${r.nama_sarana} pada ${tanggalSingkat(r.tanggal_pinjam)}, ${rentangJam(r.jam_mulai, r.jam_selesai)}`;
	function susunDaftar(rows) {
		const ids = rows.map((r) => r.id_peminjaman);
		const lampiran = suratRepo.lampiranPeminjaman(ids);
		const penyerahan = repo.penyerahanByIds(ids);
		const pengembalian = pengembalianRepo.byIds(ids);
		return rows.map((r) => {
			const serah = penyerahan.find((p) => p.id_peminjaman === r.id_peminjaman);
			const kembali = pengembalian.find((p) => p.id_peminjaman === r.id_peminjaman);
			return {
				id: r.id_peminjaman,
				facilityId: r.id_sarana,
				requester: r.nama_mahasiswa,
				nim: r.nim,
				date: r.tanggal_pinjam,
				start: r.jam_mulai,
				end: r.jam_selesai,
				purpose: r.nama_kegiatan,
				stage: r.status,
				diajukanPada: r.tanggal_pengajuan,
				catatan: r.catatan ?? void 0,
				lampiran: lampiran.filter((l) => l.id_peminjaman === r.id_peminjaman).map(toLampiranDto),
				penyerahan: serah && {
					kunciRuangan: serah.kunci_ruangan,
					atk: serah.atk ?? void 0,
					keterangan: serah.keterangan ?? void 0,
					tanggal: serah.tanggal_penyerahan
				},
				pengembalian: kembali && {
					status: kembali.status_verifikasi,
					kondisi: kembali.kondisi_sarana,
					catatan: kembali.catatan ?? void 0,
					tanggal: kembali.tanggal_pengembalian
				}
			};
		});
	}
	const dto = (id) => susunDaftar([akses.ambil(id)])[0];
	/** Surat yang wajib ada & valid sebelum peminjaman bisa dikonfirmasi. */
	const suratBelumValid = (row) => {
		const syarat = unitRepo.syaratSurat(row.unit_kode);
		const lampiran = suratRepo.lampiranPeminjaman([row.id_peminjaman]);
		return syarat.some((jenis) => !lampiran.some((l) => l.jenis === jenis && l.status_verifikasi === "valid"));
	};
	return {
		/** Mahasiswa menerima daftar miliknya; admin menerima pengajuan untuk badannya. */
		daftar(user) {
			if (user.role === "mahasiswa") return susunDaftar(repo.daftar({ idMahasiswa: user.id }));
			return user.unit && unitRepo.cari(user.unit)?.kelolaSarana ? susunDaftar(repo.daftar({ unit: user.unit })) : [];
		},
		/** UC3 - Mengajukan peminjaman. */
		ajukan(mahasiswa, body) {
			const obj = bodyObjek(body);
			const idSarana = bilanganBulat(obj.facilityId);
			const sarana = idSarana ? saranaRepo.cari(idSarana) : void 0;
			if (!sarana) throw notFound("Fasilitas tidak ditemukan.");
			const alasan = alasanTidakBisaDipinjam(sarana.status_ketersediaan);
			if (alasan) throw badRequest(alasan);
			if (!obj.date) throw badRequest("Tanggal wajib diisi.");
			if (!isTanggal(obj.date)) throw badRequest("Tanggal tidak valid.");
			if (obj.date < sekarang().tanggal) throw badRequest("Tanggal peminjaman tidak boleh sebelum hari ini.");
			if (!obj.start || !obj.end || !isJam(obj.start) || !isJam(obj.end)) throw badRequest("Jam mulai dan jam selesai wajib diisi.");
			if (obj.end <= obj.start) throw badRequest("Jam selesai harus setelah jam mulai.");
			if (saranaRepo.adaBentrok(sarana.id_sarana, obj.date, obj.start, obj.end)) throw conflict("Jadwal bentrok dengan peminjaman lain pada rentang waktu ini.");
			const tutup = saranaRepo.tutupBentrok(sarana.id_sarana, obj.date, obj.start, obj.end);
			if (tutup) throw conflict(`Fasilitas ditutup pada rentang waktu tersebut: ${tutup.alasan}.`);
			const input = obj.lampiran === void 0 ? {} : bodyObjek(obj.lampiran);
			const lampiran = unitRepo.syaratSurat(sarana.unit_kode).map((jenis) => {
				const idSurat = bilanganBulat(input[jenis]);
				if (!idSurat) throw badRequest(`Surat persetujuan ${NAMA_JENIS$1[jenis]} wajib dilampirkan.`);
				const surat = suratRepo.cariSurat(idSurat);
				if (!surat || surat.jenis !== jenis || surat.id_mahasiswa !== mahasiswa.id) throw badRequest("Surat tidak ditemukan atau bukan milik Anda.");
				return idSurat;
			});
			const id = inTransaction(db, () => {
				const baru = repo.simpan({
					idMahasiswa: mahasiswa.id,
					idSarana: sarana.id_sarana,
					namaKegiatan: teks(obj.purpose) || "-",
					tanggal: obj.date,
					mulai: obj.start,
					selesai: obj.end,
					waktuPengajuan: jam.now().toISOString()
				});
				for (const idSurat of lampiran) suratRepo.simpanLampiran(idSurat, { idPeminjaman: baru });
				return baru;
			});
			notifier.kirimKeUnit(sarana.unit_kode, "Pengajuan peminjaman baru", `${mahasiswa.name} mengajukan ${sarana.nama_sarana}.`);
			return dto(id);
		},
		/** Use case "Membatalkan pengajuan". */
		batalkan(mahasiswa, id) {
			if (akses.milikMahasiswa(mahasiswa, id).status !== "menunggu") throw conflict("Hanya pengajuan yang masih menunggu yang dapat dibatalkan.");
			repo.ubahStatus(id, "dibatalkan", null, null, jam.now().toISOString());
			return dto(id);
		},
		/** UC7 - Mengonfirmasi peminjaman. */
		setujui(admin, id) {
			const row = akses.untukAdmin(admin, id);
			if (row.status !== "menunggu") throw conflict("Pengajuan ini sudah diputuskan.");
			const sarana = saranaRepo.cari(row.id_sarana);
			const alasan = sarana && alasanTidakBisaDipinjam(sarana.status_ketersediaan);
			if (alasan) throw badRequest(alasan);
			if (suratBelumValid(row)) throw badRequest("Peminjaman tidak dapat dikonfirmasi sebelum surat valid.");
			if (saranaRepo.adaBentrok(row.id_sarana, row.tanggal_pinjam, row.jam_mulai, row.jam_selesai, id) || saranaRepo.tutupBentrok(row.id_sarana, row.tanggal_pinjam, row.jam_mulai, row.jam_selesai)) throw conflict("Jadwal bentrok, konfirmasi tidak diproses.");
			repo.ubahStatus(id, "dipinjam", null, admin.id, jam.now().toISOString());
			notifier.kirim(row.id_mahasiswa, "Pengajuan disetujui", `${ringkasan(row)}.`);
			return dto(id);
		},
		/** Use case "Menolak peminjaman". */
		tolak(admin, id, body) {
			const row = akses.untukAdmin(admin, id);
			if (row.status !== "menunggu") throw conflict("Pengajuan ini sudah diputuskan.");
			const alasan = teks(bodyObjek(body).alasan);
			if (!alasan) throw badRequest("Alasan penolakan wajib diisi.");
			repo.ubahStatus(id, "ditolak", alasan, admin.id, jam.now().toISOString());
			notifier.kirim(row.id_mahasiswa, "Pengajuan ditolak", `${ringkasan(row)}. Alasan: ${alasan}`);
			return dto(id);
		},
		/** Admin_BAA.berikanKunciDanATK() - hanya untuk badan yang menyerahkan kunci (unit.perlu_penyerahan). */
		serahkanKunci(admin, id, body) {
			const row = akses.untukAdmin(admin, id);
			if (!unitRepo.cari(row.unit_kode)?.perluPenyerahan) throw badRequest("Badan ini tidak menyerahkan kunci ruangan dan ATK.");
			if (row.status !== "dipinjam") throw conflict("Kunci hanya dapat diserahkan untuk peminjaman yang dikonfirmasi.");
			if (dto(id).penyerahan) throw conflict("Kunci dan ATK sudah diserahkan.");
			const obj = bodyObjek(body);
			const kunci = teks(obj.kunciRuangan);
			if (!kunci) throw badRequest("Kunci ruangan wajib diisi.");
			repo.simpanPenyerahan({
				idPeminjaman: id,
				tanggal: sekarang().tanggal,
				kunci,
				atk: teksOpsional(obj.atk),
				keterangan: teksOpsional(obj.keterangan),
				idAdmin: admin.id
			});
			notifier.kirim(row.id_mahasiswa, "Kunci & ATK diserahkan", `${row.nama_sarana}: kunci ${kunci}.`);
			return dto(id);
		},
		/** Mengirim pengingat pengembalian kepada mahasiswa. */
		ingatkan(admin, id) {
			const row = akses.untukAdmin(admin, id);
			if (row.status !== "dipinjam") throw conflict("Pengingat hanya untuk peminjaman yang sedang berjalan.");
			notifier.kirim(row.id_mahasiswa, "Pengingat pengembalian", `Mohon kembalikan ${row.nama_sarana} (batas ${tanggalSingkat(row.tanggal_pinjam)}, ${row.jam_selesai.replace(":", ".")}).`);
		},
		detail: dto
	};
}
//#endregion
//#region server/modules/peminjaman/pengembalian.repository.ts
function createPengembalianRepository(db) {
	return {
		cari: (idPeminjaman) => queryOne(db, "SELECT * FROM pengembalian WHERE id_peminjaman = ?", idPeminjaman),
		byIds(ids) {
			if (!ids.length) return [];
			return queryAll(db, `SELECT * FROM pengembalian WHERE id_peminjaman IN (${placeholders(ids.length)})`, ...ids);
		},
		/** Mahasiswa.kembalikanSarana(): pengembalian diajukan, menunggu verifikasi admin. */
		ajukan(idPeminjaman, tanggal, tujuan, kondisi, catatan) {
			execute(db, `INSERT INTO pengembalian (id_peminjaman, tanggal_pengembalian, tujuan_pengembalian, kondisi_sarana, catatan)
         VALUES (?, ?, ?, ?, ?)`, idPeminjaman, tanggal, tujuan, kondisi, catatan);
		},
		/** Pengembalian.verifikasiPengembalian(): membuat catatan bila mahasiswa belum mengajukan. */
		verifikasi(d) {
			execute(db, `INSERT INTO pengembalian
           (id_peminjaman, tanggal_pengembalian, tujuan_pengembalian, kondisi_sarana, catatan, status_verifikasi, id_admin, tanggal_verifikasi)
         VALUES (?, ?, ?, ?, ?, 'terverifikasi', ?, ?)
         ON CONFLICT (id_peminjaman) DO UPDATE SET
           kondisi_sarana = excluded.kondisi_sarana, catatan = excluded.catatan,
           status_verifikasi = 'terverifikasi', id_admin = excluded.id_admin,
           tanggal_verifikasi = excluded.tanggal_verifikasi`, d.idPeminjaman, d.tanggal, d.tujuan, d.kondisi, d.catatan, d.idAdmin, d.waktu);
		}
	};
}
//#endregion
//#region server/modules/peminjaman/pengembalian.service.ts
const KONDISI = [
	"baik",
	"rusak",
	"hilang"
];
function createPengembalianService(d) {
	const sekarang = () => waktuLokal(d.jam.now(), d.timezone);
	return {
		/** Mahasiswa.kembalikanSarana() - mahasiswa menyatakan sarana sudah dikembalikan. */
		ajukan(mahasiswa, id, body) {
			const row = d.akses.milikMahasiswa(mahasiswa, id);
			if (row.status !== "dipinjam") throw conflict("Hanya peminjaman yang sedang berjalan yang dapat dikembalikan.");
			if (d.repo.cari(id)) throw conflict("Pengembalian sudah diajukan dan menunggu verifikasi.");
			const obj = bodyObjek(body ?? {});
			const kondisi = pilihan(obj.kondisi, KONDISI) ?? "baik";
			d.repo.ajukan(id, sekarang().tanggal, row.unit_kode, kondisi, teksOpsional(obj.catatan));
			d.notifier.kirimKeUnit(row.unit_kode, "Pengembalian diajukan", `${mahasiswa.name} mengembalikan ${row.nama_sarana}.`);
			return d.peminjaman.detail(id);
		},
		/** UC8 - Memverifikasi pengembalian (periksa kondisi, lalu selesaikan peminjaman). */
		verifikasi(admin, id, body) {
			const row = d.akses.untukAdmin(admin, id);
			if (row.status !== "dipinjam") throw conflict("Peminjaman ini tidak sedang berjalan.");
			const obj = bodyObjek(body ?? {});
			const kondisi = pilihan(obj.kondisi, KONDISI) ?? "baik";
			const catatan = teks(obj.catatan);
			const { tanggal, gabungan } = sekarang();
			const terlambat = gabungan > `${row.tanggal_pinjam} ${row.jam_selesai}`;
			let ringkas = kondisi === "baik" ? terlambat ? "Dikembalikan terlambat" : "Dikembalikan tepat waktu" : `Selesai dengan catatan: sarana ${kondisi}`;
			if (catatan) ringkas += `. ${catatan}`;
			inTransaction(d.db, () => {
				d.repo.verifikasi({
					idPeminjaman: id,
					tanggal,
					tujuan: row.unit_kode,
					kondisi,
					catatan: catatan || null,
					idAdmin: admin.id,
					waktu: d.jam.now().toISOString()
				});
				d.peminjamanRepo.ubahStatus(id, "dikembalikan", ringkas, admin.id, d.jam.now().toISOString());
				if (kondisi !== "baik") d.saranaRepo.ubahStatus(row.id_sarana, kondisi, catatan || kondisi);
			});
			d.notifier.kirim(row.id_mahasiswa, "Pengembalian diverifikasi", `${row.nama_sarana}: ${ringkas}.`);
			return d.peminjaman.detail(id);
		}
	};
}
//#endregion
//#region server/modules/sarana/sarana.repository.ts
const STATUS_AKTIF = "('menunggu', 'dipinjam')";
function createSaranaRepository(db) {
	return {
		daftar: () => queryAll(db, "SELECT * FROM sarana WHERE dihapus_pada IS NULL ORDER BY id_sarana"),
		cari: (id) => queryOne(db, "SELECT * FROM sarana WHERE id_sarana = ? AND dihapus_pada IS NULL", id),
		tambah(unit, d) {
			return execute(db, `INSERT INTO sarana (unit_kode, nama_sarana, jenis_sarana, ikon, lokasi, kondisi, deskripsi, merk, spesifikasi, jumlah_stok)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, unit, d.nama, d.jenis, d.ikon, d.lokasi, d.kondisi, d.deskripsi, d.merk, d.spesifikasi, d.jumlahStok).id;
		},
		ubah(id, d) {
			execute(db, `UPDATE sarana SET nama_sarana = ?, jenis_sarana = ?, ikon = ?, lokasi = ?, kondisi = ?,
                deskripsi = ?, merk = ?, spesifikasi = ?, jumlah_stok = ?
         WHERE id_sarana = ?`, d.nama, d.jenis, d.ikon, d.lokasi, d.kondisi, d.deskripsi, d.merk, d.spesifikasi, d.jumlahStok, id);
		},
		/** Sarana.updateStatus() */
		ubahStatus(id, status, kondisi) {
			if (kondisi === void 0) execute(db, "UPDATE sarana SET status_ketersediaan = ? WHERE id_sarana = ?", status, id);
			else execute(db, "UPDATE sarana SET status_ketersediaan = ?, kondisi = ? WHERE id_sarana = ?", status, kondisi, id);
		},
		hapusLunak(id, waktu) {
			execute(db, "UPDATE sarana SET dihapus_pada = ? WHERE id_sarana = ?", waktu, id);
		},
		/** Peminjaman yang sudah dimulai tetapi belum dikembalikan, per sarana. */
		peminjamanBerjalan(sekarang) {
			const rows = queryAll(db, `SELECT id_sarana, tanggal_pinjam, jam_selesai FROM peminjaman
         WHERE status = 'dipinjam' AND tanggal_pinjam || ' ' || jam_mulai <= ?
         ORDER BY tanggal_pinjam, jam_mulai`, sekarang);
			return new Map(rows.map((r) => [r.id_sarana, {
				tanggal: r.tanggal_pinjam,
				selesai: r.jam_selesai
			}]));
		},
		jadwalPeminjaman: (idSarana) => queryAll(db, `SELECT id_peminjaman, tanggal_pinjam, jam_mulai, jam_selesai, status FROM peminjaman
         WHERE id_sarana = ? AND status IN ${STATUS_AKTIF} ORDER BY tanggal_pinjam, jam_mulai`, idSarana),
		jumlahPeminjamanAktif: (idSarana) => queryOne(db, `SELECT COUNT(*) AS n FROM peminjaman WHERE id_sarana = ? AND status IN ${STATUS_AKTIF}`, idSarana)?.n ?? 0,
		/** Ada peminjaman aktif lain yang beririsan dengan rentang waktu ini? */
		adaBentrok(idSarana, tanggal, mulai, selesai, kecualiId = 0) {
			return !!queryOne(db, `SELECT 1 FROM peminjaman
         WHERE id_sarana = ? AND tanggal_pinjam = ? AND status IN ${STATUS_AKTIF}
           AND id_peminjaman <> ? AND jam_mulai < ? AND ? < jam_selesai`, idSarana, tanggal, kecualiId, selesai, mulai);
		},
		/** Jadwal tutup yang beririsan (mengembalikan alasannya). */
		tutupBentrok: (idSarana, tanggal, mulai, selesai) => queryOne(db, `SELECT * FROM jadwal_tutup
         WHERE id_sarana = ? AND tanggal = ? AND jam_mulai < ? AND ? < jam_selesai`, idSarana, tanggal, selesai, mulai),
		daftarTutup: (idSarana) => queryAll(db, "SELECT * FROM jadwal_tutup WHERE id_sarana = ? ORDER BY tanggal, jam_mulai", idSarana),
		cariTutup: (id) => queryOne(db, "SELECT * FROM jadwal_tutup WHERE id_jadwal_tutup = ?", id),
		tambahTutup(idSarana, tanggal, mulai, selesai, alasan, idAdmin, waktu) {
			return execute(db, `INSERT INTO jadwal_tutup (id_sarana, tanggal, jam_mulai, jam_selesai, alasan, id_admin, dibuat_pada)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, idSarana, tanggal, mulai, selesai, alasan, idAdmin, waktu).id;
		},
		hapusTutup(id) {
			execute(db, "DELETE FROM jadwal_tutup WHERE id_jadwal_tutup = ?", id);
		}
	};
}
//#endregion
//#region server/modules/sarana/sarana.routes.ts
function saranaRoutes(r, service) {
	r.get("/sarana", "user", () => service.daftar());
	r.get("/sarana/:id", "user", ({ params }) => service.detail(idParam(params.id)));
	r.get("/sarana/:id/jadwal", "user", ({ params }) => service.jadwal(idParam(params.id)));
	r.post("/sarana", "admin", ({ user, body }) => service.tambah(user, body));
	r.put("/sarana/:id", "admin", ({ user, params, body }) => service.ubah(user, idParam(params.id), body));
	r.patch("/sarana/:id/status", "admin", ({ user, params, body }) => service.ubahStatus(user, idParam(params.id), body));
	r.delete("/sarana/:id", "admin", ({ user, params }) => service.hapus(user, idParam(params.id)));
	r.post("/sarana/:id/jadwal-tutup", "admin", ({ user, params, body }) => service.tambahJadwalTutup(user, idParam(params.id), body));
	r.delete("/sarana/:id/jadwal-tutup/:idTutup", "admin", ({ user, params }) => service.hapusJadwalTutup(user, idParam(params.id), idParam(params.idTutup)));
}
//#endregion
//#region server/modules/surat/surat.routes.ts
function suratRoutes(r, service) {
	r.get("/permohonan-surat", "user", ({ user }) => service.daftarPermohonan(user));
	r.post("/permohonan-surat/kegiatan", "mahasiswa", ({ user, body }) => service.ajukanKegiatan(user, body));
	r.post("/permohonan-surat/bauk", "mahasiswa", ({ user, body }) => service.ajukanSuratBauk(user, body));
	r.post("/permohonan-surat/:id/setujui", "admin", ({ user, params }) => service.setujui(user, idParam(params.id)));
	r.post("/permohonan-surat/:id/tolak", "admin", ({ user, params, body }) => service.tolak(user, idParam(params.id), body));
	r.get("/permohonan-surat/:id/berkas", "user", ({ user, params }) => service.unduhBerkas(user, idParam(params.id)));
	r.get("/surat", "mahasiswa", ({ user, query }) => service.daftarSurat(user, query.get("jenis")));
	r.get("/surat/:id/unduh", "user", ({ user, params }) => service.unduhSurat(user, idParam(params.id)));
	r.post("/lampiran/:id/verifikasi", "admin", ({ user, params, body }) => service.verifikasiLampiran(user, idParam(params.id), body));
}
//#endregion
//#region server/lib/pdf.ts
const escape = (s) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
/** Memecah teks panjang menjadi beberapa baris berdasarkan jumlah karakter. */
function bungkus(teks, maksKarakter) {
	const hasil = [];
	let baris = "";
	for (const kata of teks.split(/\s+/).filter(Boolean)) if (baris && `${baris} ${kata}`.length > maksKarakter) {
		hasil.push(baris);
		baris = kata;
	} else baris = baris ? `${baris} ${kata}` : kata;
	if (baris) hasil.push(baris);
	return hasil.length ? hasil : [""];
}
function buatPdf(baris) {
	let y = 790;
	const aliran = [];
	for (const b of baris) {
		const ukuran = b.ukuran ?? 11;
		y -= (b.jarakAtas ?? 0) + ukuran * 1.55;
		aliran.push(`BT /${b.tebal ? "F2" : "F1"} ${ukuran} Tf 56 ${y.toFixed(1)} Td (${escape(b.teks)}) Tj ET`);
	}
	const isi = aliran.join("\n");
	const objek = [
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
		"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
		"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
		`<< /Length ${Buffer.byteLength(isi, "latin1")} >>\nstream\n${isi}\nendstream`
	];
	let dokumen = "%PDF-1.4\n";
	const offset = [];
	objek.forEach((o, i) => {
		offset.push(Buffer.byteLength(dokumen, "latin1"));
		dokumen += `${i + 1} 0 obj\n${o}\nendobj\n`;
	});
	const awalXref = Buffer.byteLength(dokumen, "latin1");
	dokumen += `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n`;
	dokumen += offset.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
	dokumen += `trailer\n<< /Size ${objek.length + 1} /Root 1 0 R >>\nstartxref\n${awalXref}\n%%EOF`;
	return Buffer.from(dokumen, "latin1");
}
//#endregion
//#region server/modules/surat/surat.dokumen.ts
const JUDUL = {
	kemahasiswaan: "SURAT PERSETUJUAN KEMAHASISWAAN",
	bauk: "SURAT PERSETUJUAN BAUK"
};
/** Menyusun isi PDF surat persetujuan dari data surat. */
function susunSuratPdf(surat, namaUnitPenerbit) {
	const baris = [
		{
			teks: "SISTEM PEMINJAMAN SARANA & PRASARANA KAMPUS",
			ukuran: 11
		},
		{
			teks: JUDUL[surat.jenis],
			ukuran: 16,
			tebal: true,
			jarakAtas: 6
		},
		{
			teks: `Nomor: ${surat.nomor_surat}`,
			jarakAtas: 4
		},
		{
			teks: `Yang bertanda tangan di bawah ini, ${namaUnitPenerbit}, menyatakan menyetujui:`,
			jarakAtas: 22
		},
		{
			teks: `Nama        : ${surat.nama_mahasiswa}`,
			jarakAtas: 10
		},
		{ teks: `NIM         : ${surat.nim}` },
		{ teks: `Kegiatan    : ${surat.nama_kegiatan}` },
		{ teks: `Tanggal     : ${tanggalPanjang(surat.tanggal_kegiatan)}` }
	];
	if (surat.nama_sarana) baris.push({ teks: `Sarana      : ${surat.nama_sarana}` });
	bungkus(surat.deskripsi, 80).forEach((teks, i) => baris.push({ teks: i === 0 ? `Deskripsi   : ${teks}` : `              ${teks}` }));
	baris.push({
		teks: `Diterbitkan pada ${tanggalPanjang(surat.tanggal_terbit)} oleh ${surat.nama_penerbit}.`,
		jarakAtas: 22
	}, {
		teks: `Kode verifikasi: ${surat.kode_verifikasi}`,
		tebal: true,
		ukuran: 13,
		jarakAtas: 22
	}, {
		teks: "Keaslian surat dapat diperiksa di sistem dengan nomor surat dan kode verifikasi di atas.",
		ukuran: 9,
		jarakAtas: 8
	});
	return buatPdf(baris);
}
//#endregion
//#region server/modules/surat/surat.service.ts
const JENIS = ["kemahasiswaan", "bauk"];
const NAMA_JENIS = {
	kemahasiswaan: "Kemahasiswaan",
	bauk: "BAUK"
};
const ALFABET_KODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function createSuratService({ db, repo, saranaRepo, unitRepo, notifier, berkas, jam, timezone }) {
	const hariIni = () => waktuLokal(jam.now(), timezone).tanggal;
	const suratDto = (s, tampilkanKode) => ({
		id: s.id_surat,
		jenis: s.jenis,
		nomorSurat: s.nomor_surat,
		kodeVerifikasi: tampilkanKode ? s.kode_verifikasi : void 0,
		tanggalTerbit: s.tanggal_terbit,
		fileSurat: s.file_surat,
		namaKegiatan: s.nama_kegiatan
	});
	const unitPenerbit = (jenis) => unitRepo.daftar().find((u) => u.jenisSuratTerbit === jenis);
	/** Admin yang berhak memutuskan permohonan berjenis tertentu. */
	const pastikanPenerbit = (admin, jenis) => {
		if (unitPenerbit(jenis)?.code !== admin.unit) throw forbidden(`Hanya Admin ${NAMA_JENIS[jenis]} yang dapat memutuskan permohonan ini.`);
	};
	function susunDaftar(rows, tampilkanKode) {
		const ids = rows.map((r) => r.id_permohonan);
		const lampiran = repo.lampiranPermohonan(ids);
		const surat = repo.suratByPermohonan(ids);
		return rows.map((r) => {
			const s = surat.find((x) => x.id_permohonan === r.id_permohonan);
			return {
				id: r.id_permohonan,
				jenis: r.jenis,
				requester: r.nama_mahasiswa,
				nim: r.nim,
				namaKegiatan: r.nama_kegiatan,
				tanggalKegiatan: r.tanggal_kegiatan,
				deskripsi: r.deskripsi,
				facilityId: r.id_sarana ?? void 0,
				facilityName: r.nama_sarana ?? void 0,
				berkasNama: r.berkas_nama ?? void 0,
				status: r.status,
				catatan: r.catatan ?? void 0,
				diajukanPada: r.tanggal_pengajuan,
				lampiran: lampiran.filter((l) => l.id_permohonan === r.id_permohonan).map(toLampiranDto),
				surat: s ? suratDto(s, tampilkanKode) : void 0
			};
		});
	}
	const ambilPermohonan = (id) => {
		const p = repo.cariPermohonan(id);
		if (!p) throw notFound("Permohonan tidak ditemukan.");
		return p;
	};
	/** Surat milik mahasiswa dengan jenis tertentu; error bila tidak ditemukan. */
	const ambilSuratMilik = (idSurat, mahasiswa, jenis) => {
		const s = repo.cariSurat(idSurat);
		if (!s || s.jenis !== jenis || s.id_mahasiswa !== mahasiswa.id) throw badRequest("Surat tidak ditemukan atau bukan milik Anda.");
		return s;
	};
	function buatKodeUnik() {
		for (;;) {
			const kode = Array.from({ length: 8 }, () => ALFABET_KODE[randomInt(32)]).join("");
			if (!repo.kodeSudahAda(kode)) return kode;
		}
	}
	function dataKegiatan(obj) {
		const namaKegiatan = teks(obj.namaKegiatan);
		const deskripsi = teks(obj.deskripsi);
		if (!namaKegiatan || !deskripsi || !obj.tanggalKegiatan) throw badRequest("Data wajib belum lengkap.");
		if (!isTanggal(obj.tanggalKegiatan)) throw badRequest("Tanggal kegiatan tidak valid.");
		return {
			namaKegiatan,
			deskripsi,
			tanggalKegiatan: obj.tanggalKegiatan
		};
	}
	return {
		/** UC1 - Mengajukan permohonan kegiatan (surat Kemahasiswaan). */
		ajukanKegiatan(mahasiswa, body) {
			const obj = bodyObjek(body);
			const data = dataKegiatan(obj);
			const file = berkas.simpan(obj.berkas, FORMAT_DOKUMEN);
			const id = repo.simpanPermohonan({
				jenis: "kemahasiswaan",
				idMahasiswa: mahasiswa.id,
				...data,
				idSarana: null,
				berkasNama: file?.nama ?? null,
				berkasPath: file?.path ?? null,
				waktu: jam.now().toISOString()
			});
			const unit = unitPenerbit("kemahasiswaan");
			if (unit) notifier.kirimKeUnit(unit.code, "Permohonan kegiatan baru", `${mahasiswa.name} mengajukan "${data.namaKegiatan}".`);
			return susunDaftar([ambilPermohonan(id)], true)[0];
		},
		/** UC4 - Mengajukan permohonan surat BAUK (syarat meminjam sarana BAA). */
		ajukanSuratBauk(mahasiswa, body) {
			const obj = bodyObjek(body);
			const data = dataKegiatan(obj);
			const idSarana = bilanganBulat(obj.facilityId);
			const sarana = idSarana ? saranaRepo.cari(idSarana) : void 0;
			if (!sarana) throw badRequest("Pilih sarana yang akan dipinjam.");
			if (!unitRepo.syaratSurat(sarana.unit_kode).includes("bauk")) throw badRequest("Sarana ini tidak memerlukan surat BAUK.");
			const idSurat = bilanganBulat(obj.suratKemahasiswaanId);
			if (!idSurat) throw badRequest("Surat Kemahasiswaan wajib dilampirkan.");
			ambilSuratMilik(idSurat, mahasiswa, "kemahasiswaan");
			const id = inTransaction(db, () => {
				const baru = repo.simpanPermohonan({
					jenis: "bauk",
					idMahasiswa: mahasiswa.id,
					...data,
					idSarana: sarana.id_sarana,
					berkasNama: null,
					berkasPath: null,
					waktu: jam.now().toISOString()
				});
				repo.simpanLampiran(idSurat, { idPermohonan: baru });
				return baru;
			});
			const unit = unitPenerbit("bauk");
			if (unit) notifier.kirimKeUnit(unit.code, "Permohonan surat BAUK baru", `${mahasiswa.name} meminta surat untuk ${sarana.nama_sarana}.`);
			return susunDaftar([ambilPermohonan(id)], true)[0];
		},
		/** Mahasiswa melihat permohonannya; admin melihat permohonan jenis yang diterbitkan badannya. */
		daftarPermohonan(user) {
			if (user.role === "mahasiswa") return susunDaftar(repo.daftarPermohonan({ idMahasiswa: user.id }), true);
			const jenis = user.unit ? unitRepo.cari(user.unit)?.jenisSuratTerbit : null;
			return jenis ? susunDaftar(repo.daftarPermohonan({ jenis }), false) : [];
		},
		/** UC2 / UC6 - menyetujui permohonan dan menerbitkan surat. */
		setujui(admin, id) {
			const p = ambilPermohonan(id);
			pastikanPenerbit(admin, p.jenis);
			if (p.status !== "menunggu") throw conflict("Permohonan ini sudah diputuskan.");
			if (p.jenis === "bauk") {
				if (repo.lampiranPermohonan([id]).find((l) => l.jenis === "kemahasiswaan")?.status_verifikasi !== "valid") throw badRequest("Surat tidak dapat diterbitkan sebelum surat Kemahasiswaan valid.");
			}
			const sekarang = jam.now();
			const tanggal = hariIni();
			const nomor = inTransaction(db, () => {
				const nomorBaru = `${String(repo.jumlahSuratTahun(p.jenis, tanggal.slice(0, 4)) + 1).padStart(4, "0")}/${admin.unit}/${bulanRomawi(tanggal)}/${tanggal.slice(0, 4)}`;
				repo.simpanSurat({
					jenis: p.jenis,
					idPermohonan: id,
					nomor: nomorBaru,
					kode: buatKodeUnik(),
					tanggal,
					file: `surat-${p.jenis}-${nomorBaru.replaceAll("/", "-")}.pdf`,
					idPenerbit: admin.id
				});
				repo.putuskanPermohonan(id, "disetujui", null, admin.id, sekarang.toISOString());
				return nomorBaru;
			});
			notifier.kirim(p.id_mahasiswa, "Permohonan disetujui", `Surat ${NAMA_JENIS[p.jenis]} nomor ${nomor} untuk "${p.nama_kegiatan}" sudah terbit dan dapat diunduh.`);
			return susunDaftar([ambilPermohonan(id)], false)[0];
		},
		tolak(admin, id, body) {
			const p = ambilPermohonan(id);
			pastikanPenerbit(admin, p.jenis);
			if (p.status !== "menunggu") throw conflict("Permohonan ini sudah diputuskan.");
			const alasan = teks(bodyObjek(body).alasan);
			if (!alasan) throw badRequest("Alasan penolakan wajib diisi.");
			repo.putuskanPermohonan(id, "ditolak", alasan, admin.id, jam.now().toISOString());
			notifier.kirim(p.id_mahasiswa, "Permohonan ditolak", `"${p.nama_kegiatan}" ditolak: ${alasan}`);
			return susunDaftar([ambilPermohonan(id)], false)[0];
		},
		/** Daftar surat terbit milik mahasiswa (untuk dipilih sebagai lampiran). */
		daftarSurat(mahasiswa, jenisQuery) {
			const jenis = jenisQuery ? pilihan(jenisQuery, JENIS) : null;
			if (jenisQuery && !jenis) throw badRequest("Jenis surat tidak valid.");
			return repo.daftarSuratMahasiswa(mahasiswa.id, jenis ?? void 0).map((s) => suratDto(s, true));
		},
		/** Mahasiswa.unduhSuratPersetujuan() / Surat_Persetujuan.unduh() */
		unduhSurat(user, id) {
			const surat = repo.cariSurat(id);
			if (!surat) throw notFound("Surat tidak ditemukan.");
			if (user.role === "mahasiswa" && surat.id_mahasiswa !== user.id) throw forbidden();
			return new FileResponse(susunSuratPdf(surat, unitRepo.cari(surat.unit_penerbit)?.name ?? surat.unit_penerbit), "application/pdf", surat.file_surat);
		},
		unduhBerkas(user, id) {
			const p = ambilPermohonan(id);
			if (!p.berkas_path || !p.berkas_nama) throw notFound("Permohonan ini tidak memiliki berkas.");
			const pemilik = user.role === "mahasiswa" && p.id_mahasiswa === user.id;
			const penerbit = user.role === "admin" && unitPenerbit(p.jenis)?.code === user.unit;
			if (!pemilik && !penerbit) throw forbidden();
			return new FileResponse(berkas.baca(p.berkas_path), mimeDari(p.berkas_nama), p.berkas_nama);
		},
		/** UC5 - memverifikasi surat yang dilampirkan dengan nomor surat + kode verifikasi. */
		verifikasiLampiran(admin, id, body) {
			const lampiran = repo.cariLampiran(id);
			if (!lampiran) throw notFound("Lampiran tidak ditemukan.");
			if ((lampiran.id_peminjaman ? repo.unitPeminjamanLampiran(lampiran.id_peminjaman) : unitPenerbit(repo.jenisPermohonan(lampiran.id_permohonan ?? 0) ?? "bauk")?.code) !== admin.unit) throw forbidden("Lampiran ini bukan untuk badan Anda.");
			const obj = bodyObjek(body);
			const kode = teks(obj.kode).toUpperCase();
			if (!kode) throw badRequest("Kode verifikasi wajib diisi.");
			const valid = repo.cariSurat(lampiran.id_surat)?.kode_verifikasi === kode;
			const catatan = valid ? null : teks(obj.catatan) || "Kode verifikasi tidak sesuai dengan surat yang diterbitkan.";
			repo.setVerifikasi(id, valid ? "valid" : "tidak_valid", catatan, admin.id, jam.now().toISOString());
			const pemilik = repo.pemilikLampiran(id);
			if (!valid && pemilik) notifier.kirim(pemilik, "Surat tidak valid", `Surat ${lampiran.nomor_surat} dinyatakan tidak valid. ${catatan}`);
			return toLampiranDto(repo.cariLampiran(id));
		}
	};
}
//#endregion
//#region server/modules/unit/unit.repository.ts
function createUnitRepository(db) {
	const syaratSurat = (kode) => queryAll(db, "SELECT jenis_surat FROM unit_syarat_surat WHERE unit_kode = ? ORDER BY jenis_surat", kode).map((r) => r.jenis_surat);
	const toDto = (r) => ({
		code: r.kode,
		name: r.nama,
		kelolaSarana: r.kelola_sarana === 1,
		jenisSuratTerbit: r.jenis_surat_terbit,
		syaratSurat: syaratSurat(r.kode),
		perluPenyerahan: r.perlu_penyerahan === 1
	});
	return {
		daftar: () => queryAll(db, "SELECT * FROM unit ORDER BY rowid").map(toDto),
		cari(kode) {
			const row = queryOne(db, "SELECT * FROM unit WHERE kode = ?", kode);
			return row ? toDto(row) : void 0;
		},
		syaratSurat
	};
}
//#endregion
//#region server/modules/unit/unit.routes.ts
function unitRoutes(r, repo) {
	r.get("/unit", "user", () => repo.daftar());
}
//#endregion
//#region server/app.ts
/**
* Merakit seluruh aplikasi: repository -> service -> routes.
* Menambah fitur baru = membuat modul baru di server/modules lalu mendaftarkannya di sini.
*/
function createApp({ config: config$1 = config, jam = jamSistem, db = openDatabase(config$1.dbPath) } = {}) {
	const berkas = createBerkasStore(config$1.uploadDir, config$1.maxUploadBytes);
	const timezone = config$1.timezone;
	const unitRepo = createUnitRepository(db);
	const saranaRepo = createSaranaRepository(db);
	const suratRepo = createSuratRepository(db);
	const peminjamanRepo = createPeminjamanRepository(db);
	const pengembalianRepo = createPengembalianRepository(db);
	const notifikasiRepo = createNotifikasiRepository(db);
	const notifier = createNotifier(notifikasiRepo, jam);
	const authService = createAuthService(createAuthRepository(db), jam, config$1.sessionDays);
	const saranaService = createSaranaService({
		repo: saranaRepo,
		unitRepo,
		jam,
		timezone
	});
	const suratService = createSuratService({
		db,
		repo: suratRepo,
		saranaRepo,
		unitRepo,
		notifier,
		berkas,
		jam,
		timezone
	});
	const akses = createPeminjamanAkses(peminjamanRepo);
	const peminjamanService = createPeminjamanService({
		db,
		repo: peminjamanRepo,
		pengembalianRepo,
		saranaRepo,
		suratRepo,
		unitRepo,
		notifier,
		jam,
		timezone,
		akses
	});
	const pengembalianService = createPengembalianService({
		db,
		repo: pengembalianRepo,
		peminjamanRepo,
		saranaRepo,
		akses,
		peminjaman: peminjamanService,
		notifier,
		jam,
		timezone
	});
	const kerusakanService = createKerusakanService({
		repo: createKerusakanRepository(db),
		akses,
		notifier,
		berkas,
		jam
	});
	const router = createRouter({
		authenticate: (token) => authService.authenticate(token),
		maxBodyBytes: config$1.maxBodyBytes
	});
	authRoutes(router, authService);
	unitRoutes(router, unitRepo);
	saranaRoutes(router, saranaService);
	suratRoutes(router, suratService);
	peminjamanRoutes(router, peminjamanService, pengembalianService);
	kerusakanRoutes(router, kerusakanService);
	laporanRoutes(router, createLaporanRepository(db), unitRepo);
	notifikasiRoutes(router, createNotifikasiService(notifikasiRepo));
	return {
		router,
		db
	};
}
//#endregion
//#region server/db/seed.ts
/** Password akun demo. Default '123' mengikuti prototipe; ganti lewat SEED_PASSWORD. */
const PASSWORD_DEMO = process.env.SEED_PASSWORD ?? "123";
/** Kode verifikasi tetap untuk surat demo, agar mudah dicoba saat verifikasi. */
const KODE_DEMO = "KM7QD4XB";
const insert = (db, tabel, data) => {
	const kolom = Object.keys(data);
	return execute(db, `INSERT INTO ${tabel} (${kolom.join(", ")}) VALUES (${kolom.map(() => "?").join(", ")})`, ...Object.values(data)).id;
};
/**
* Mengisi data awal: unit, syarat surat, akun, katalog sarana (urutan id tetap: 1-14),
* dan contoh permohonan, surat, peminjaman, serta notifikasi.
* Tanggal dihitung relatif terhadap hari ini. Tidak melakukan apa pun bila sudah ada pengguna.
*/
function seedDatabase(db, jam = jamSistem, timezone = config.timezone) {
	if (queryOne(db, "SELECT 1 FROM pengguna LIMIT 1")) return false;
	const hari = waktuLokal(jam.now(), timezone).tanggal;
	const D = (n) => tambahHari(hari, n);
	const ts = (tanggal, jamLokal) => (/* @__PURE__ */ new Date(`${tanggal}T${jamLokal}:00+07:00`)).toISOString();
	inTransaction(db, () => {
		const unit = (kode, nama, kelola, terbit, serah) => insert(db, "unit", {
			kode,
			nama,
			kelola_sarana: kelola,
			jenis_surat_terbit: terbit,
			perlu_penyerahan: serah
		});
		unit("BAA", "Biro Administrasi Akademik", 1, null, 1);
		unit("BAUK", "Biro Administrasi Umum & Kepegawaian", 1, "bauk", 0);
		unit("KTI", "Komputasi dan Teknologi Informasi", 1, null, 0);
		unit("KEMAHASISWAAN", "Kemahasiswaan", 0, "kemahasiswaan", 0);
		for (const [u, jenis] of [
			["BAA", "kemahasiswaan"],
			["BAA", "bauk"],
			["BAUK", "kemahasiswaan"]
		]) insert(db, "unit_syarat_surat", {
			unit_kode: u,
			jenis_surat: jenis
		});
		const hash = hashPassword(PASSWORD_DEMO);
		const akun = (nama, email, peran, extra) => insert(db, "pengguna", {
			nama,
			email,
			password_hash: hash,
			peran,
			...extra
		});
		const andrean = akun("Andrean Satria Bagaskara", "251111012@mhs.ubhinus.ac.id", "mahasiswa", {
			nim: "251-111-012",
			program_studi: "Teknik Informatika",
			no_hp: "081234567001"
		});
		const jovan = akun("Jovan Ni'am Fairuz Zaky", "jovan@mhs.ubhinus.ac.id", "mahasiswa", {
			nim: "251-111-015",
			program_studi: "Teknik Informatika",
			no_hp: "081234567002"
		});
		const adminKmhs = akun("Rina Wulandari", "kemahasiswaan@ubhinus.ac.id", "admin", { unit_kerja: "KEMAHASISWAAN" });
		const adminBauk = akun("Hadi Santoso", "bauk@ubhinus.ac.id", "admin", { unit_kerja: "BAUK" });
		akun("Maya Kusuma", "baa@ubhinus.ac.id", "admin", { unit_kerja: "BAA" });
		const adminKti = akun("Devan Aldo Vobiscum", "devan@ubhinus.ac.id", "admin", { unit_kerja: "KTI" });
		const sarana = (unitKode, nama, jenis, ikon, lokasi, extra = {}) => insert(db, "sarana", {
			unit_kode: unitKode,
			nama_sarana: nama,
			jenis_sarana: jenis,
			ikon,
			lokasi,
			...extra
		});
		sarana("BAA", "A 1.1", "inventaris", "door", "Gedung A, Lantai 1", {
			jumlah_stok: 1,
			status_ketersediaan: "perawatan",
			kondisi: "AC sedang diperbaiki"
		});
		sarana("BAA", "A 1.2", "inventaris", "door", "Gedung A, Lantai 1", { jumlah_stok: 1 });
		sarana("BAA", "A 1.3", "inventaris", "door", "Gedung A, Lantai 1", {
			jumlah_stok: 1,
			status_ketersediaan: "perawatan"
		});
		sarana("BAA", "A 1.4", "inventaris", "door", "Gedung A, Lantai 1", { jumlah_stok: 1 });
		sarana("BAA", "A 1.5", "inventaris", "door", "Gedung A, Lantai 1", { jumlah_stok: 1 });
		sarana("BAUK", "Sport Hall", "inventaris", "dumbbell", "Gedung A, Lantai 3", { jumlah_stok: 1 });
		sarana("BAA", "Ruang Seminar", "inventaris", "door", "Gedung A", { jumlah_stok: 1 });
		sarana("BAUK", "AULA E", "inventaris", "door", "Gedung E", { jumlah_stok: 1 });
		sarana("BAA", "Creative Zone", "inventaris", "palette", "Gedung B, Lantai 2", { jumlah_stok: 1 });
		sarana("BAA", "Perpustakaan", "inventaris", "door", "Gedung A", { jumlah_stok: 1 });
		sarana("BAUK", "Meja Panjang", "inventaris", "door", "Belum ditentukan", { jumlah_stok: 5 });
		sarana("BAUK", "Kursi", "inventaris", "door", "Belum ditentukan", { jumlah_stok: 50 });
		sarana("KTI", "Proyektor", "elektronik", "projector", "Belum ditentukan");
		sarana("KTI", "Sound System", "elektronik", "monitor", "Belum ditentukan");
		const pKmhs = insert(db, "permohonan_surat", {
			jenis: "kemahasiswaan",
			id_mahasiswa: andrean,
			nama_kegiatan: "Turnamen Futsal Antar Angkatan",
			tanggal_kegiatan: D(-14),
			deskripsi: "Turnamen futsal tahunan antar angkatan.",
			status: "disetujui",
			id_admin: adminKmhs,
			tanggal_pengajuan: ts(D(-20), "09:00"),
			tanggal_persetujuan: ts(D(-19), "13:00")
		});
		const nomorKmhs = `0001/KEMAHASISWAAN/${bulanRomawi(D(-19))}/${D(-19).slice(0, 4)}`;
		const sKmhs = insert(db, "surat_persetujuan", {
			jenis: "kemahasiswaan",
			id_permohonan: pKmhs,
			nomor_surat: nomorKmhs,
			kode_verifikasi: KODE_DEMO,
			tanggal_terbit: D(-19),
			file_surat: `surat-kemahasiswaan-${nomorKmhs.replaceAll("/", "-")}.pdf`,
			id_penerbit: adminKmhs
		});
		insert(db, "permohonan_surat", {
			jenis: "kemahasiswaan",
			id_mahasiswa: jovan,
			nama_kegiatan: "Seminar Nasional Teknologi",
			tanggal_kegiatan: D(20),
			deskripsi: "Seminar nasional dengan pembicara dari industri.",
			status: "menunggu",
			tanggal_pengajuan: ts(D(-1), "09:00")
		});
		const peminjaman = (mhs, idSarana, kegiatan, tanggal, mulai, selesai, status, diajukan, catatan = null, admin = null) => insert(db, "peminjaman", {
			id_mahasiswa: mhs,
			id_sarana: idSarana,
			nama_kegiatan: kegiatan,
			tanggal_pengajuan: ts(diajukan, "08:10"),
			tanggal_pinjam: tanggal,
			jam_mulai: mulai,
			jam_selesai: selesai,
			status,
			catatan,
			id_admin: status === "menunggu" ? null : admin,
			tanggal_keputusan: status === "menunggu" ? null : ts(diajukan, "09:00")
		});
		peminjaman(jovan, 14, "Praktikum Pemrograman", D(1), "13:00", "15:00", "menunggu", hari);
		peminjaman(andrean, 13, "Presentasi kelompok", hari, "09:00", "16:00", "dipinjam", D(-1), null, adminKti);
		const pKursi = peminjaman(andrean, 12, "Workshop Desain", D(-2), "08:00", "10:00", "dikembalikan", D(-3), "Dikembalikan tepat waktu", adminBauk);
		insert(db, "lampiran_surat", {
			id_surat: sKmhs,
			id_peminjaman: pKursi,
			status_verifikasi: "valid",
			id_verifikator: adminBauk,
			tanggal_verifikasi: ts(D(-3), "08:00")
		});
		insert(db, "pengembalian", {
			id_peminjaman: pKursi,
			tanggal_pengembalian: D(-2),
			tujuan_pengembalian: "BAUK",
			kondisi_sarana: "baik",
			status_verifikasi: "terverifikasi",
			id_admin: adminBauk,
			tanggal_verifikasi: ts(D(-2), "17:00")
		});
		const notif = (idUser, judul, isi, waktu) => insert(db, "notifikasi", {
			id_user: idUser,
			judul,
			isi,
			dibuat_pada: waktu,
			sudah_dibaca: 0
		});
		notif(andrean, "Pengajuan disetujui", "Proyektor hari ini, 09.00–16.00.", ts(D(-1), "09:30"));
		notif(adminKti, "Pengajuan peminjaman baru", "Jovan Ni'am Fairuz Zaky mengajukan Sound System.", ts(hari, "07:00"));
	});
	return true;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	if (process.argv.includes("--reset")) {
		for (const f of [
			config.dbPath,
			`${config.dbPath}-wal`,
			`${config.dbPath}-shm`
		]) if (existsSync(f)) rmSync(f);
	}
	const db = openDatabase(config.dbPath);
	console.log(seedDatabase(db) ? `Data awal dibuat di ${config.dbPath}. Password akun demo: ${PASSWORD_DEMO}` : "Database sudah berisi data. Gunakan \"npm run db:reset\" untuk mengulang dari awal.");
}
//#endregion
export { config, createApp, openDatabase, queryOne, seedDatabase };
