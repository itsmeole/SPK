/**
 * Data & Penyimpanan Lokal (LocalStorage)
 * SPK Pemilihan Metode Pemadaman Kebakaran Hutan dan Lahan (Metode SMART)
 * Struktur tabel mengikuti Tabel 3.8 Proposal Skripsi Leonard Putra Sanjaya.
 */

const STORAGE_KEY = 'spk_smart_karhutla_v1';

const CONDITION_DEFINITIONS = [
  {
    key: 'jenis_lahan',
    label: 'Jenis Lahan',
    options: [
      { value: 'gambut', label: 'Lahan Gambut' },
      { value: 'mineral', label: 'Lahan Mineral' }
    ]
  },
  {
    key: 'akses_darat',
    label: 'Ketersediaan Akses Darat',
    options: [
      { value: 'ada', label: 'Tersedia' },
      { value: 'tidak', label: 'Tidak Tersedia' }
    ]
  },
  {
    key: 'sumber_air',
    label: 'Ketersediaan Sumber Air',
    options: [
      { value: 'ada', label: 'Tersedia dalam Jangkauan' },
      { value: 'tidak', label: 'Tidak Tersedia' }
    ]
  },
  {
    key: 'helikopter_tersedia',
    label: 'Ketersediaan Helikopter / Pesawat',
    options: [
      { value: 'ada', label: 'Tersedia' },
      { value: 'tidak', label: 'Tidak Tersedia' }
    ]
  },
  {
    key: 'jarak_pandang',
    label: 'Jarak Pandang Udara',
    options: [
      { value: 'memadai', label: 'Memadai' },
      { value: 'tidak', label: 'Terbatas / Tertutup Asap Pekat' }
    ]
  },
  {
    key: 'awan_potensial',
    label: 'Keberadaan Awan Potensial',
    options: [
      { value: 'ada', label: 'Terdapat Awan Potensial' },
      { value: 'tidak', label: 'Tidak Ada Awan Potensial' }
    ]
  }
];

const DEFAULT_SCENARIO = {
  jenis_lahan: 'gambut',
  akses_darat: 'ada',
  sumber_air: 'ada',
  helikopter_tersedia: 'ada',
  jarak_pandang: 'memadai',
  awan_potensial: 'tidak'
};

function createDefaultDatabase() {
  return {
    // Tabel pengguna: id_pengguna, nama, username, password, peran
    pengguna: [
      {
        id_pengguna: 1,
        nama: 'Administrator Sistem',
        username: 'admin',
        password: '123',
        peran: 'admin'
      },
      {
        id_pengguna: 2,
        nama: 'Dr. Hendra Wijaya',
        username: 'pakar1',
        password: '123',
        peran: 'pakar'
      },
      {
        id_pengguna: 3,
        nama: 'Petugas Pengendalian Karhutla',
        username: 'petugas',
        password: '123',
        peran: 'pengguna'
      }
    ],

    // Tabel kriteria (Tabel 2.2): id_kriteria, kode, nama, atribut, keterangan
    kriteria: [
      {
        id_kriteria: 1,
        kode: 'C1',
        nama: 'Efektivitas pemadaman',
        atribut: 'manfaat',
        keterangan: 'Kemampuan memadamkan api permukaan dan bara serta mencegah api menyala kembali'
      },
      {
        id_kriteria: 2,
        kode: 'C2',
        nama: 'Biaya operasional',
        atribut: 'biaya',
        keterangan: 'Biaya peralatan, bahan bakar, personel, dan sarana pendukung'
      },
      {
        id_kriteria: 3,
        kode: 'C3',
        nama: 'Waktu pengerahan',
        atribut: 'biaya',
        keterangan: 'Lama persiapan hingga metode mulai bekerja di lokasi'
      },
      {
        id_kriteria: 4,
        kode: 'C4',
        nama: 'Kebutuhan sumber air',
        atribut: 'biaya',
        keterangan: 'Banyaknya air yang harus tersedia di sekitar lokasi'
      },
      {
        id_kriteria: 5,
        kode: 'C5',
        nama: 'Kemampuan menjangkau lokasi sulit',
        atribut: 'manfaat',
        keterangan: 'Kemampuan bekerja di lokasi yang jauh atau minim akses darat'
      },
      {
        id_kriteria: 6,
        kode: 'C6',
        nama: 'Keselamatan petugas',
        atribut: 'manfaat',
        keterangan: 'Tingkat keamanan petugas selama operasi'
      }
    ],

    // Tabel alternatif (Tabel 3.1): id_alternatif, kode, nama, deskripsi
    alternatif: [
      {
        id_alternatif: 1,
        kode: 'A1',
        nama: 'Pemadaman darat langsung',
        deskripsi: 'Penyemprotan air dengan pompa atau pemukulan api dengan peralatan tangan oleh regu darat'
      },
      {
        id_alternatif: 2,
        kode: 'A2',
        nama: 'Suntik gambut',
        deskripsi: 'Penyaluran air bertekanan ke dalam lapisan gambut yang terbakar melalui batang nosel'
      },
      {
        id_alternatif: 3,
        kode: 'A3',
        nama: 'Sekat bakar',
        deskripsi: 'Pembersihan jalur bahan bakar untuk menahan dan membatasi pergerakan api'
      },
      {
        id_alternatif: 4,
        kode: 'A4',
        nama: 'Water bombing',
        deskripsi: 'Penjatuhan air dari helikopter atau pesawat, terutama untuk lokasi yang sulit dijangkau dari darat'
      },
      {
        id_alternatif: 5,
        kode: 'A5',
        nama: 'Operasi modifikasi cuaca',
        deskripsi: 'Penyemaian awan potensial untuk mendatangkan hujan di area kebakaran'
      }
    ],

    // Tabel bobot (Tabel 3.4): id_bobot, id_pengguna, id_kriteria, nilai_bobot (skala 10-100)
    bobot: [
      { id_bobot: 1, id_pengguna: 2, id_kriteria: 1, nilai_bobot: 60 },
      { id_bobot: 2, id_pengguna: 2, id_kriteria: 2, nilai_bobot: 10 },
      { id_bobot: 3, id_pengguna: 2, id_kriteria: 3, nilai_bobot: 40 },
      { id_bobot: 4, id_pengguna: 2, id_kriteria: 4, nilai_bobot: 20 },
      { id_bobot: 5, id_pengguna: 2, id_kriteria: 5, nilai_bobot: 30 },
      { id_bobot: 6, id_pengguna: 2, id_kriteria: 6, nilai_bobot: 50 }
    ],

    // Tabel penilaian (Tabel 3.5 + nilai dasar A5): id_penilaian, id_pengguna, id_alternatif, id_kriteria, nilai (skala 1-5)
    penilaian: [
      // A1: Pemadaman darat langsung
      { id_penilaian: 1, id_pengguna: 2, id_alternatif: 1, id_kriteria: 1, nilai: 3 },
      { id_penilaian: 2, id_pengguna: 2, id_alternatif: 1, id_kriteria: 2, nilai: 2 },
      { id_penilaian: 3, id_pengguna: 2, id_alternatif: 1, id_kriteria: 3, nilai: 2 },
      { id_penilaian: 4, id_pengguna: 2, id_alternatif: 1, id_kriteria: 4, nilai: 4 },
      { id_penilaian: 5, id_pengguna: 2, id_alternatif: 1, id_kriteria: 5, nilai: 2 },
      { id_penilaian: 6, id_pengguna: 2, id_alternatif: 1, id_kriteria: 6, nilai: 2 },

      // A2: Suntik gambut
      { id_penilaian: 7, id_pengguna: 2, id_alternatif: 2, id_kriteria: 1, nilai: 5 },
      { id_penilaian: 8, id_pengguna: 2, id_alternatif: 2, id_kriteria: 2, nilai: 2 },
      { id_penilaian: 9, id_pengguna: 2, id_alternatif: 2, id_kriteria: 3, nilai: 3 },
      { id_penilaian: 10, id_pengguna: 2, id_alternatif: 2, id_kriteria: 4, nilai: 4 },
      { id_penilaian: 11, id_pengguna: 2, id_alternatif: 2, id_kriteria: 5, nilai: 2 },
      { id_penilaian: 12, id_pengguna: 2, id_alternatif: 2, id_kriteria: 6, nilai: 3 },

      // A3: Sekat bakar
      { id_penilaian: 13, id_pengguna: 2, id_alternatif: 3, id_kriteria: 1, nilai: 3 },
      { id_penilaian: 14, id_pengguna: 2, id_alternatif: 3, id_kriteria: 2, nilai: 3 },
      { id_penilaian: 15, id_pengguna: 2, id_alternatif: 3, id_kriteria: 3, nilai: 4 },
      { id_penilaian: 16, id_pengguna: 2, id_alternatif: 3, id_kriteria: 4, nilai: 1 },
      { id_penilaian: 17, id_pengguna: 2, id_alternatif: 3, id_kriteria: 5, nilai: 2 },
      { id_penilaian: 18, id_pengguna: 2, id_alternatif: 3, id_kriteria: 6, nilai: 3 },

      // A4: Water bombing
      { id_penilaian: 19, id_pengguna: 2, id_alternatif: 4, id_kriteria: 1, nilai: 3 },
      { id_penilaian: 20, id_pengguna: 2, id_alternatif: 4, id_kriteria: 2, nilai: 5 },
      { id_penilaian: 21, id_pengguna: 2, id_alternatif: 4, id_kriteria: 3, nilai: 3 },
      { id_penilaian: 22, id_pengguna: 2, id_alternatif: 4, id_kriteria: 4, nilai: 3 },
      { id_penilaian: 23, id_pengguna: 2, id_alternatif: 4, id_kriteria: 5, nilai: 5 },
      { id_penilaian: 24, id_pengguna: 2, id_alternatif: 4, id_kriteria: 6, nilai: 4 },

      // A5: Operasi modifikasi cuaca (nilai referensi ketika awan potensial tersedia)
      { id_penilaian: 25, id_pengguna: 2, id_alternatif: 5, id_kriteria: 1, nilai: 3 },
      { id_penilaian: 26, id_pengguna: 2, id_alternatif: 5, id_kriteria: 2, nilai: 5 },
      { id_penilaian: 27, id_pengguna: 2, id_alternatif: 5, id_kriteria: 3, nilai: 5 },
      { id_penilaian: 28, id_pengguna: 2, id_alternatif: 5, id_kriteria: 4, nilai: 1 },
      { id_penilaian: 29, id_pengguna: 2, id_alternatif: 5, id_kriteria: 5, nilai: 5 },
      { id_penilaian: 30, id_pengguna: 2, id_alternatif: 5, id_kriteria: 6, nilai: 5 }
    ],

    // Tabel aturan (Tabel 3.3): id_aturan, id_alternatif, kondisi, nilai_syarat
    aturan: [
      // A1: Ada akses darat dan sumber air
      { id_aturan: 1, id_alternatif: 1, kondisi: 'akses_darat', nilai_syarat: 'ada' },
      { id_aturan: 2, id_alternatif: 1, kondisi: 'sumber_air', nilai_syarat: 'ada' },

      // A2: Lahan gambut, ada akses darat dan sumber air
      { id_aturan: 3, id_alternatif: 2, kondisi: 'jenis_lahan', nilai_syarat: 'gambut' },
      { id_aturan: 4, id_alternatif: 2, kondisi: 'akses_darat', nilai_syarat: 'ada' },
      { id_aturan: 5, id_alternatif: 2, kondisi: 'sumber_air', nilai_syarat: 'ada' },

      // A3: Ada akses darat
      { id_aturan: 6, id_alternatif: 3, kondisi: 'akses_darat', nilai_syarat: 'ada' },

      // A4: Ada sumber air dalam jangkauan, helikopter tersedia, dan jarak pandang memadai
      { id_aturan: 7, id_alternatif: 4, kondisi: 'sumber_air', nilai_syarat: 'ada' },
      { id_aturan: 8, id_alternatif: 4, kondisi: 'helikopter_tersedia', nilai_syarat: 'ada' },
      { id_aturan: 9, id_alternatif: 4, kondisi: 'jarak_pandang', nilai_syarat: 'memadai' },

      // A5: Terdapat awan potensial
      { id_aturan: 10, id_alternatif: 5, kondisi: 'awan_potensial', nilai_syarat: 'ada' }
    ]
  };
}

const DB = {
  load() {
    if (typeof localStorage === 'undefined') {
      return createDefaultDatabase();
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createDefaultDatabase();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.kriteria) || !Array.isArray(parsed.alternatif)) {
        const seed = createDefaultDatabase();
        this.save(seed);
        return seed;
      }
      return parsed;
    } catch {
      const seed = createDefaultDatabase();
      this.save(seed);
      return seed;
    }
  },

  save(data) {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  },

  reset() {
    const seed = createDefaultDatabase();
    this.save(seed);
    return seed;
  },

  nextId(list, key) {
    if (!list.length) return 1;
    return Math.max(...list.map(item => Number(item[key]) || 0)) + 1;
  }
};

function getConditionLabel(key) {
  const def = CONDITION_DEFINITIONS.find(c => c.key === key);
  return def ? def.label : key;
}

function getConditionOptionLabel(key, value) {
  const def = CONDITION_DEFINITIONS.find(c => c.key === key);
  if (!def) return value;
  const opt = def.options.find(o => o.value === value);
  return opt ? opt.label : value;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STORAGE_KEY,
    CONDITION_DEFINITIONS,
    DEFAULT_SCENARIO,
    createDefaultDatabase,
    DB,
    getConditionLabel,
    getConditionOptionLabel
  };
}
