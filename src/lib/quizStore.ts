
import { useEffect, useState } from "react";

// Education quiz data + localStorage-backed result tracking.
// Each required learning module (finance, marketing) has a 5-question quiz.
// Users must score >= PASSING_SCORE to unlock the funding stage.

export const PASSING_SCORE = 70;

export interface QuizQuestion {
  q: string;
  options: string[];
  correct: number;
  explanation: string;
}

export interface QuizDef {
  id: string;
  moduleId: string;
  title: string;
  subtitle: string;
  questions: QuizQuestion[];
}


export const QUIZZES: QuizDef[] = [
  {
    id: "finance",
    moduleId: "finance",
    title: "Kuis Manajemen Keuangan",
    subtitle: "Uji pemahaman pengelolaan keuangan UMKM",
    questions: [
      {
        q: "Apa fungsi utama arus kas (cash flow) dalam bisnis UMKM?",
        options: [
          "Menghitung jumlah karyawan",
          "Memantau uang masuk dan keluar agar bisnis tetap likuid",
          "Menentukan warna logo perusahaan",
          "Mengukur tinggi gedung kantor",
        ],
        correct: 1,
        explanation:
          "Arus kas memantau uang masuk dan keluar agar bisnis tetap memiliki likuiditas.",
      },
      {
        q: "Mengapa keuangan pribadi dan bisnis harus dipisahkan?",
        options: [
          "Agar laporan akurat dan keputusan bisnis tepat",
          "Agar pajak menjadi lebih mahal",
          "Supaya bisa membeli barang pribadi lebih banyak",
          "Tidak penting sama sekali",
        ],
        correct: 0,
        explanation:
          "Pemisahan memudahkan pencatatan dan evaluasi kondisi usaha.",
      },
      {
        q: "Apa yang dimaksud dengan profit margin?",
        options: [
          "Total biaya operasional",
          "Jumlah total penjualan",
          "Persentase laba dari penjualan",
          "Jumlah utang perusahaan",
        ],
        correct: 2,
        explanation:
          "Profit margin menunjukkan persentase laba terhadap penjualan.",
      },
      {
        q: "Dana darurat bisnis idealnya dapat menutup biaya operasional selama?",
        options: [
          "1 hari",
          "3–6 bulan",
          "5 tahun",
          "Tidak perlu dana darurat",
        ],
        correct: 1,
        explanation:
          "Dana darurat membantu usaha menghadapi kondisi tak terduga.",
      },
      {
        q: "Apa manfaat pencatatan keuangan yang rapi bagi UMKM?",
        options: [
          "Membuat investor sulit percaya",
          "Tidak ada manfaatnya",
          "Meningkatkan transparansi dan kepercayaan investor",
          "Hanya untuk perusahaan besar",
        ],
        correct: 2,
        explanation:
          "Catatan keuangan membantu menunjukkan kondisi usaha kepada calon investor.",
      },
    ],
  },
  {
    id: "marketing",
    moduleId: "marketing",
    title: "Kuis Pemasaran Digital",
    subtitle: "Uji strategi pemasaran digital UMKM",
    questions: [
      {
        q: "Apa tujuan utama target audience?",
        options: [
          "Menjual ke semua orang tanpa fokus",
          "Mengarahkan pemasaran ke kelompok yang paling relevan",
          "Menghabiskan anggaran iklan",
          "Menghindari pelanggan baru",
        ],
        correct: 1,
        explanation:
          "Audiens sasaran membuat pemasaran lebih relevan dan efisien.",
      },
      {
        q: "Apa arti konversi dalam pemasaran digital?",
        options: [
          "Jumlah pengikut media sosial",
          "Pengunjung melakukan tindakan yang diinginkan, misalnya membeli",
          "Jumlah gambar di website",
          "Lama loading halaman",
        ],
        correct: 1,
        explanation:
          "Konversi terjadi ketika pengguna melakukan tindakan yang ditargetkan.",
      },
      {
        q: "Mengapa konten media sosial perlu konsisten?",
        options: [
          "Menjaga keterlibatan audiens dan pengenalan merek",
          "Agar akun cepat diblokir",
          "Supaya tidak perlu strategi",
          "Tidak berpengaruh",
        ],
        correct: 0,
        explanation:
          "Konsistensi membantu audiens mengenali merek dan mengikuti konten.",
      },
      {
        q: "Apa keunggulan pemasaran digital bagi UMKM?",
        options: [
          "Selalu gratis",
          "Tidak bisa diukur",
          "Hasil relatif terjangkau dan dapat diukur",
          "Hanya untuk perusahaan besar",
        ],
        correct: 2,
        explanation:
          "Kinerja pemasaran digital dapat diukur menggunakan data.",
      },
      {
        q: "Apa fungsi call-to-action (CTA)?",
        options: [
          "Menghias halaman",
          "Mendorong audiens melakukan langkah berikutnya",
          "Menambah jumlah kata",
          "Memperlambat website",
        ],
        correct: 1,
        explanation:
          "CTA mendorong tindakan seperti membeli atau mendaftar.",
      },
    ],
  },
  {
    id: "fundReporting",
    moduleId: "fundReporting",
    title: "Kuis Pelaporan Penggunaan Dana",
    subtitle: "Uji pemahaman transparansi dana crowdfunding",
    questions: [
      {
        q: "Apa tujuan utama laporan penggunaan dana crowdfunding?",
        options: [
          "Menyembunyikan pengeluaran usaha",
          "Menunjukkan penggunaan dana secara transparan kepada investor",
          "Menghapus catatan transaksi",
          "Menghindari evaluasi usaha",
        ],
        correct: 1,
        explanation:
          "Laporan membantu investor mengetahui bagaimana dana digunakan.",
      },
      {
        q: "Bukti apa yang paling tepat untuk mendukung pengeluaran bisnis?",
        options: [
          "Perkiraan tanpa catatan",
          "Pesan lisan saja",
          "Nota, kuitansi, atau bukti transaksi yang relevan",
          "Unggahan yang tidak terkait",
        ],
        correct: 2,
        explanation:
          "Bukti transaksi membantu memverifikasi pengeluaran yang dilaporkan.",
      },
      {
        q: "Jika realisasi penggunaan dana berbeda dari rencana, apa yang sebaiknya dilakukan?",
        options: [
          "Mengubah laporan tanpa penjelasan",
          "Melaporkan perbedaan dan memberikan alasan serta bukti",
          "Menghapus rencana awal",
          "Tidak memberi tahu investor",
        ],
        correct: 1,
        explanation:
          "Perbedaan perlu dijelaskan agar laporan tetap transparan dan dapat dievaluasi.",
      },
      {
        q: "Kapan laporan milestone sebaiknya diserahkan?",
        options: [
          "Setelah milestone selesai sesuai ketentuan proyek",
          "Hanya ketika investor bertanya",
          "Tidak perlu diserahkan",
          "Sebelum pekerjaan dimulai tanpa pembaruan",
        ],
        correct: 0,
        explanation:
          "Laporan diserahkan sesuai jadwal dan persyaratan milestone proyek.",
      },
      {
        q: "Apa yang sebaiknya dilakukan jika laporan penggunaan dana diminta revisi?",
        options: [
          "Mengabaikan permintaan",
          "Menghapus seluruh bukti",
          "Memperbaiki laporan berdasarkan masukan dan melampirkan bukti yang diperlukan",
          "Mengirim laporan yang sama tanpa perubahan",
        ],
        correct: 2,
        explanation:
          "Revisi yang disertai bukti membantu proses verifikasi dan akuntabilitas.",
      },
    ],
  },
  {
    id: "walletSecurity",
    moduleId: "walletSecurity",
    title: "Kuis Keamanan Wallet dan Transaksi Web3",
    subtitle: "Uji pemahaman keamanan aset dan transaksi blockchain",
    questions: [
      {
        q: "Apa yang harus dilakukan terhadap seed phrase wallet?",
        options: [
          "Membagikannya kepada admin",
          "Menyimpannya secara rahasia dan aman",
          "Mengunggahnya ke media sosial",
          "Mengirimkannya kepada calon investor",
        ],
        correct: 1,
        explanation:
          "Seed phrase memberikan kendali atas wallet dan tidak boleh dibagikan.",
      },
      {
        q: "Apa tindakan yang tepat ketika situs meminta seed phrase untuk menghubungkan wallet?",
        options: [
          "Langsung memasukkannya",
          "Mengirimkannya melalui chat",
          "Jangan memasukkannya dan periksa keaslian situs",
          "Membagikannya kepada semua anggota tim",
        ],
        correct: 2,
        explanation:
          "Permintaan seed phrase merupakan tanda bahaya; koneksi wallet normal tidak memerlukan seed phrase.",
      },
      {
        q: "Apa yang perlu diperiksa sebelum menandatangani transaksi blockchain?",
        options: [
          "Hanya warna tombol",
          "Detail transaksi, alamat tujuan, jaringan, dan izin yang diminta",
          "Jumlah pengikut situs",
          "Nama file yang diunduh saja",
        ],
        correct: 1,
        explanation:
          "Memeriksa detail transaksi membantu menghindari kesalahan dan permintaan berbahaya.",
      },
      {
        q: "Apa risiko menggunakan jaringan blockchain yang salah?",
        options: [
          "Transaksi pasti gratis",
          "Saldo otomatis bertambah",
          "Transaksi atau aset dapat tidak sampai ke tujuan yang diharapkan",
          "Wallet menjadi kebal terhadap penipuan",
        ],
        correct: 2,
        explanation:
          "Pastikan jaringan sesuai dengan aplikasi dan alamat tujuan sebelum bertransaksi.",
      },
      {
        q: "Apa yang sebaiknya dilakukan jika menerima permintaan tanda tangan yang tidak dipahami?",
        options: [
          "Menyetujuinya secepat mungkin",
          "Meminjamkan wallet kepada pengirim",
          "Mengabaikannya tanpa memeriksa apa pun",
          "Jangan menyetujui sebelum memahami detail dan memverifikasi sumbernya",
        ],
        correct: 3,
        explanation:
          "Jangan menandatangani transaksi atau izin yang tidak dipahami atau belum diverifikasi.",
      },
    ],
  },
];


export const getQuizById = (id: string) =>
  QUIZZES.find((quiz) => quiz.id === id);

export interface QuizResult {
  quizId: string;
  score: number;
  correctCount: number;
  total: number;
  passed: boolean;
  attempts: number;
  answers: number[];
  completedAt: number;
}

export type QuizResults = Record<string, QuizResult>;

const KEY = "educhain.quiz.v1";
const listeners = new Set<() => void>();

// Beri tahu hook pada tab yang sama bahwa hasil kuis telah berubah.
const notifyQuizUpdated = () => {
  listeners.forEach((listener) => listener());

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("educhain:quiz-updated"));
  }
};

export const getQuizResults = (): QuizResults => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as QuizResults) : {};
  } catch {
    return {};
  }
};

export const getQuizResult = (
  id: string,
): QuizResult | undefined => getQuizResults()[id];

export const saveQuizResult = (
  quizId: string,
  answers: number[],
): QuizResult => {
  const quiz = getQuizById(quizId);

  if (!quiz) {
    throw new Error("Quiz not found: " + quizId);
  }

  const correctCount = quiz.questions.reduce(
    (count, question, index) =>
      count + (answers[index] === question.correct ? 1 : 0),
    0,
  );

  const total = quiz.questions.length;
  const score =
    total > 0 ? Math.round((correctCount / total) * 100) : 0;

  const previousResults = getQuizResults();
  const attempts = (previousResults[quizId]?.attempts ?? 0) + 1;

  const result: QuizResult = {
    quizId,
    score,
    correctCount,
    total,
    passed: score >= PASSING_SCORE,
    attempts,
    answers,
    completedAt: Date.now(),
  };

  const nextResults = {
    ...previousResults,
    [quizId]: result,
  };

  localStorage.setItem(KEY, JSON.stringify(nextResults));
  notifyQuizUpdated();

  return result;
};

export const resetQuiz = (quizId: string) => {
  const nextResults = getQuizResults();
  delete nextResults[quizId];

  localStorage.setItem(KEY, JSON.stringify(nextResults));
  notifyQuizUpdated();
};

// Periksa kelulusan semua kuis wajib sesuai modul yang dipilih.
export const requiredQuizzesPassed = (
  moduleIds: string[],
): boolean => {
  const results = getQuizResults();

  const requiredQuizzes = QUIZZES.filter((quiz) =>
    moduleIds.includes(quiz.moduleId),
  );

  if (requiredQuizzes.length === 0) {
    return true;
  }

  return requiredQuizzes.every(
    (quiz) => results[quiz.id]?.passed === true,
  );
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) {
      listener();
    }
  };

  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
};

export const useQuizResults = (): QuizResults => {
  const [results, setResults] = useState<QuizResults>(
    () => getQuizResults(),
  );

  useEffect(() => {
    const refreshResults = () => {
      setResults(getQuizResults());
    };

    const unsubscribe = subscribe(refreshResults);

    // Sinkronisasi perubahan kuis di tab yang sama.
    window.addEventListener(
      "educhain:quiz-updated",
      refreshResults,
    );

    refreshResults();

    return () => {
      unsubscribe();
      window.removeEventListener(
        "educhain:quiz-updated",
        refreshResults,
      );
    };
  }, []);

  return results;
};
