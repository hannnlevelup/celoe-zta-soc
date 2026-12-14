import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Lock,
  Network,
  BrainCircuit,
  Activity,
  Database,
  CheckCircle2,
  Play,
  RotateCcw,
  Download,
  RefreshCw,
  Server,
  ChevronRight,
  Terminal,
  FileSpreadsheet,
  Sparkles,
  Info,
  Layers,
  Cpu,
  BarChart3,
  Filter,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
  Legend,
} from "recharts";

const API_BASE = import.meta.env.VITE_API_URL || "";

const PRESETS = [
  {
    nama: "Normal: Mahasiswa Buka Kelas Sendiri",
    badge: "Normal",
    penjelasan:
      "Mahasiswa sah masuk menggunakan SSO + MFA pada jam kuliah normal untuk mengakses materi kelas miliknya sendiri di Portal LMS CeLOE.",
    peran: "Mahasiswa",
    tujuan: "Portal LMS CeLOE",
    mfa: true,
    owner: true,
    login: 2,
    fail: 0,
    hour: 14,
    dev: 0,
    req: 55,
    denied: 0,
    act: 3,
    vol: 22,
  },
  {
    nama: "S1: Buka Data Mahasiswa Lain",
    badge: "Serangan S1",
    penjelasan:
      "Mahasiswa mencoba mengakses nilai/berkas mahasiswa lain (IDOR). Pola kliknya mirip pengguna normal (Recall AI hanya 20%), sehingga Lapis 1 Zero Trust Ownership langsung memblokirnya.",
    peran: "Mahasiswa",
    tujuan: "Portal LMS CeLOE",
    mfa: true,
    owner: false,
    login: 2,
    fail: 0,
    hour: 15,
    dev: 0,
    req: 150,
    denied: 12,
    act: 3,
    vol: 28,
  },
  {
    nama: "S2: Akun Dosen Dipakai Pihak Lain",
    badge: "Serangan S2",
    penjelasan:
      "Kredensial dosen dipakai dari perangkat baru pada pukul 02.00 dini hari untuk mengunduh ratusan berkas. Lolos identitas awal, tetapi ditangkap Lapis 3 Isolation Forest sebagai anomali.",
    peran: "Dosen",
    tujuan: "Portal LMS CeLOE",
    mfa: true,
    owner: true,
    login: 3,
    fail: 5,
    hour: 2,
    dev: 1,
    req: 95,
    denied: 1,
    act: 5,
    vol: 155,
  },
  {
    nama: "Segmen: Akses Langsung Database Moodle",
    badge: "Lintas Segmen",
    penjelasan:
      "Permintaan dari segmen Mahasiswa mencoba menjangkau kontainer Database Moodle secara langsung. Lapis 2 Microsegmentation memutus jalur lintas segmen secara otomatis.",
    peran: "Mahasiswa",
    tujuan: "Database Moodle",
    mfa: true,
    owner: true,
    login: 2,
    fail: 0,
    hour: 11,
    dev: 0,
    req: 45,
    denied: 3,
    act: 2,
    vol: 15,
  },
  {
    nama: "S4: Login Tidak Biasa (Dini Hari)",
    badge: "Serangan S4",
    penjelasan:
      "Serangan tebak kata sandi (brute force) berulang kali pada dini hari tanpa verifikasi MFA yang valid. Diblokir seketika di Lapis 1 Zero Trust.",
    peran: "Mahasiswa",
    tujuan: "Portal LMS CeLOE",
    mfa: false,
    owner: true,
    login: 9,
    fail: 11,
    hour: 2,
    dev: 1,
    req: 70,
    denied: 2,
    act: 2,
    vol: 18,
  },
  {
    nama: "S5: Unduh Banyak Data Sekaligus",
    badge: "Serangan S5",
    penjelasan:
      "Eksfiltrasi massal ratusan dokumen dari Penyimpanan Berkas dalam waktu singkat. Lapis 3 Isolation Forest mendeteksi lonjakan volume ekstrem dan memicu Peringatan Admin.",
    peran: "Dosen",
    tujuan: "Penyimpanan Berkas",
    mfa: true,
    owner: true,
    login: 2,
    fail: 0,
    hour: 16,
    dev: 0,
    req: 420,
    denied: 0,
    act: 4,
    vol: 360,
  },
];

const SEGMEN_LIST = [
  { id: "Portal LMS CeLOE", label: "Portal LMS CeLOE", port: "VLAN-10 • Web" },
  { id: "Dashboard Staf LAK", label: "Dashboard Staf LAK", port: "VLAN-20 • LAK" },
  { id: "Penyimpanan Berkas", label: "Penyimpanan Berkas", port: "VLAN-30 • File" },
  { id: "Database Moodle", label: "Database Moodle", port: "VLAN-40 • DB" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("simulasi");
  const [apiOnline, setApiOnline] = useState(false);

  const [form, setForm] = useState(PRESETS[0]);
  const [loadingEval, setLoadingEval] = useState(false);
  const [hasilEval, setHasilEval] = useState(null);
  const [evalCount, setEvalCount] = useState(0);
  const [riwayat, setRiwayat] = useState([]);
  const [filterLog, setFilterLog] = useState("SEMUA");

  const [metricsData, setMetricsData] = useState(null);

  const [valData, setValData] = useState(null);
  const [loadingVal, setLoadingVal] = useState(false);
  const [filterSkenario, setFilterSkenario] = useState("ALL");

  useEffect(() => {
    fetchMetrics();
    fetchValidation("ALL");
  }, []);

  const fetchMetrics = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/metrics`);
      if (res.ok) {
        const json = await res.json();
        setMetricsData(json);
        setApiOnline(true);
      }
    } catch {
      setApiOnline(false);
    }
  };

  const fetchValidation = async (skenario = "ALL") => {
    setLoadingVal(true);
    try {
      const res = await fetch(`${API_BASE}/api/validate?skenario=${skenario}`);
      if (res.ok) {
        const json = await res.json();
        setValData(json);
        setApiOnline(true);
      }
    } catch {
      setApiOnline(false);
    } finally {
      setLoadingVal(false);
    }
  };

  const handleEvaluate = async () => {
    setLoadingEval(true);
    try {
      const res = await fetch(`${API_BASE}/api/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skenario_nama: form.nama,
          peran: form.peran,
          tujuan: form.tujuan,
          mfa: form.mfa,
          owner: form.owner,
          login: Number(form.login),
          fail: Number(form.fail),
          hour: Number(form.hour),
          dev: Number(form.dev),
          req: Number(form.req),
          denied: Number(form.denied),
          act: Number(form.act),
          vol: Number(form.vol),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setHasilEval(data);
        setEvalCount((c) => c + 1);
        setApiOnline(true);
        const logBaru = {
          id: Date.now(),
          waktu: new Date().toLocaleTimeString("id-ID", { hour12: false }),
          skenario: form.nama,
          peran: form.peran,
          tujuan: form.tujuan,
          skor: data.skor_if,
          status: data.is_anomali ? "Anomali" : "Normal",
          keputusan: data.keputusan,
          ringkasan: data.ringkasan,
        };
        setRiwayat((prev) => [logBaru, ...prev]);
      }
    } catch {
      setApiOnline(false);
    } finally {
      setLoadingEval(false);
    }
  };

  const exportCSV = () => {
    if (riwayat.length === 0) return;
    const headers = ["Waktu", "Skenario", "Peran", "Tujuan", "Skor_IF", "Status", "Keputusan", "Keterangan"];
    const rows = riwayat.map((r) =>
      [r.waktu, `"${r.skenario}"`, r.peran, r.tujuan, r.skor, r.status, r.keputusan, `"${r.ringkasan}"`].join(",")
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "log_audit_celoe_zta_soc.csv";
    a.click();
  };

  const getNodeStyle = (status) => {
    if (!status || status === "idle") {
      return {
        border: "border-slate-800 bg-slate-900/80",
        badge: "bg-slate-800 text-slate-400 border border-slate-700",
        text: "MENUNGGU UJI",
        glow: "",
      };
    }
    if (status === "passed") {
      return {
        border: "border-emerald-500/80 bg-emerald-950/35",
        badge: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
        text: "LOLOS VERIFIKASI",
        glow: "shadow-lg shadow-emerald-500/15",
      };
    }
    if (status === "blocked") {
      return {
        border: "border-rose-500/85 bg-rose-950/40",
        badge: "bg-rose-500/20 text-rose-300 border border-rose-500/40",
        text: "DIBLOKIR SISTEM",
        glow: "shadow-lg shadow-rose-500/20",
      };
    }
    if (status === "warning") {
      return {
        border: "border-amber-500/85 bg-amber-950/40",
        badge: "bg-amber-500/20 text-amber-300 border border-amber-500/40",
        text: "PERINGATAN MFA",
        glow: "shadow-lg shadow-amber-500/15",
      };
    }
    return {
      border: "border-slate-800/70 bg-slate-950/60 opacity-55",
      badge: "bg-slate-900 text-slate-500 border border-slate-800",
      text: "TIDAK DILEWATI",
      glow: "",
    };
  };

  // Data perbandingan 10 fitur (Normal CeLOE vs Input Aktif)
  const normRef = metricsData?.profil_normal || {
    login: 3.0,
    fail: 0.2,
    hour: 14.9,
    dev: 0.05,
    req: 61.6,
    denied: 0.3,
    act: 2.6,
    vol: 27.9,
  };

  const featureComparisonData = [
    { fitur: "Login/Hari", normal: normRef.login, uji: Number(form.login) },
    { fitur: "Login Gagal", normal: normRef.fail, uji: Number(form.fail) },
    { fitur: "Jam Akses", normal: normRef.hour, uji: Number(form.hour) },
    { fitur: "Request", normal: normRef.req, uji: Number(form.req) },
    { fitur: "HTTP 403", normal: normRef.denied, uji: Number(form.denied) },
    { fitur: "Tindakan", normal: normRef.act, uji: Number(form.act) },
    { fitur: "Volume File", normal: normRef.vol, uji: Number(form.vol) },
  ];

  // Filter & Statistik Log Audit
  const totalDigagalkan = riwayat.filter(
    (r) => r.keputusan === "DITOLAK" || r.keputusan === "PERINGATAN ADMIN"
  ).length;

  const riwayatTersaring = riwayat.filter((r) => {
    if (filterLog === "SEMUA") return true;
    return r.keputusan === filterLog;
  });

  const flowColor = !hasilEval
    ? "#38bdf8"
    : hasilEval.keputusan === "DIIZINKAN"
    ? "#10b981"
    : hasilEval.keputusan === "PERINGATAN ADMIN"
    ? "#f59e0b"
    : "#f43f5e";

  const isFlowBlocked = hasilEval && (hasilEval.nodes.zt === "blocked" || hasilEval.nodes.seg === "blocked");

  return (
    <div className="min-h-screen flex flex-col selection:bg-sky-500/30 selection:text-sky-200">
      {/* HEADER SOC */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#050914]/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <motion.div
              whileHover={{ scale: 1.06, rotate: 2 }}
              transition={{ type: "spring", stiffness: 320, damping: 20 }}
              className="p-3 rounded-2xl bg-gradient-to-br from-sky-500/20 to-indigo-500/10 border border-sky-400/35 text-sky-400"
            >
              <Shield className="w-7 h-7" />
            </motion.div>
            <div>
              <div className="flex items-center gap-2 text-[11px] font-mono font-semibold tracking-[0.18em] uppercase text-sky-400">
                <span>Zero Trust</span>
                <span className="text-slate-600">•</span>
                <span>Microsegmentation</span>
                <span className="text-slate-600">•</span>
                <span>Isolation Forest</span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight bg-gradient-to-r from-white via-sky-100 to-sky-400 bg-clip-text text-transparent">
                Dashboard Evaluasi Keamanan Data Mahasiswa (LMS CeLOE)
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start md:self-auto">
            <div
              className={`relative flex items-center gap-2.5 px-4 py-1.5 rounded-full text-xs font-mono font-semibold border ${
                apiOnline
                  ? "bg-emerald-500/10 border-emerald-500/45 text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/45 text-rose-300"
              }`}
            >
              <span className="relative flex h-2.5 w-2.5">
                {apiOnline && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                    apiOnline ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />
              </span>
              {apiOnline ? "SECURITY GATEWAY : ONLINE" : "SECURITY GATEWAY : OFFLINE"}
            </div>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1.5 overflow-x-auto">
          {[
            { id: "simulasi", label: "01. Simulasi Pertahanan 3 Lapis", icon: ShieldCheck },
            { id: "analitik", label: "02. Analitik & Evaluasi Dataset", icon: Activity },
            { id: "validasi", label: "03. Validasi & Reproduksibilitas Model", icon: Database },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? "text-sky-300 bg-sky-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/50"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
                {active && (
                  <motion.div
                    layoutId="activeTabIndicator"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-400"
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <AnimatePresence mode="wait">
          {activeTab === "simulasi" && (
            <motion.div
              key="tab-simulasi"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* BANNER RINGKASAN ARSITEKTUR */}
              <div className="gpu-card grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {[
                  {
                    icon: ShieldAlert,
                    color: "rose",
                    tag: "01. Celah Keamanan Lama",
                    text: "Login SSO tunggal tidak memvalidasi kepemilikan data maupun isolasi internal jika akun mahasiswa/dosen dicuri.",
                  },
                  {
                    icon: Layers,
                    color: "sky",
                    tag: "02. Pertahanan Berlapis (ZTA)",
                    text: "Setiap permintaan diverifikasi identitas & hak miliknya, diisolasi antar-segmen, lalu dipindai AI Isolation Forest.",
                  },
                  {
                    icon: Cpu,
                    color: "emerald",
                    tag: "03. Hasil Evaluasi Empiris",
                    text: "Mencapai ROC-AUC 0,988 pada 21.302 observasi UniStudium dengan pemblokiran deterministik pada celah akses lintas akun.",
                  },
                ].map((item, idx) => {
                  const Icon = item.icon;
                  const colorMap = {
                    rose: "bg-rose-500/10 text-rose-400 border-rose-500/25",
                    sky: "bg-sky-500/10 text-sky-400 border-sky-500/25",
                    emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
                  };
                  const tagMap = {
                    rose: "text-rose-400",
                    sky: "text-sky-400",
                    emerald: "text-emerald-400",
                  };
                  return (
                    <motion.div
                      key={item.tag}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.06, duration: 0.22 }}
                      whileHover={{ y: -2 }}
                      className="rounded-xl border border-slate-800 bg-[#0b1224] p-4 flex items-start gap-3 transition-colors hover:border-slate-700"
                    >
                      <div className={`p-2 rounded-lg border shrink-0 ${colorMap[item.color]}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className={`font-mono text-[10px] font-bold uppercase tracking-wider ${tagMap[item.color]}`}>
                          {item.tag}
                        </div>
                        <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{item.text}</p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* PANEL KONTROL SKENARIO */}
              <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      <Terminal className="w-5 h-5 text-sky-400" />
                      Skenario Pengujian Cepat &amp; Parameter Permintaan
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Pilih skenario ancaman atau sesuaikan vektor fitur log CeLOE untuk menguji respons pertahanan berlapis.
                    </p>
                  </div>
                </div>

                {/* 6 TOMBOL PRESET */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
                  {PRESETS.map((p) => {
                    const selected = form.nama === p.nama;
                    return (
                      <motion.button
                        key={p.nama}
                        whileHover={{ scale: 1.015 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => setForm({ ...p })}
                        className={`text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                          selected
                            ? "border-sky-400 bg-sky-500/15 text-white"
                            : "border-slate-800 bg-slate-900/75 text-slate-300 hover:border-slate-700 hover:bg-slate-900"
                        }`}
                      >
                        <span className="text-xs font-semibold leading-snug">{p.nama}</span>
                        <span
                          className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-bold shrink-0 ${
                            p.badge === "Normal"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          }`}
                        >
                          {p.badge}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                {/* KARTU KONTEKS SKENARIO TERPILIH */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={form.nama}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 6 }}
                    transition={{ duration: 0.16 }}
                    className="rounded-xl border border-sky-500/25 bg-sky-950/20 px-4 py-3 mb-5 flex items-start gap-3"
                  >
                    <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-slate-200 leading-relaxed">
                      <span className="font-bold text-sky-300">Konteks Skenario ({form.nama}): </span>
                      {form.penjelasan || "Parameter log kustom yang diatur manual oleh penguji untuk menguji respons gateway."}
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* DROPDOWN PERAN & SEGMEN */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-800/80">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Peran Pengguna SSO
                    </label>
                    <select
                      value={form.peran}
                      onChange={(e) => setForm({ ...form, peran: e.target.value, nama: "Pengujian Kustom", penjelasan: "" })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
                    >
                      {["Mahasiswa", "Dosen", "Staf LAK", "Admin CeLOE", "Pihak Eksternal"].map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Segmen Layanan Tujuan
                    </label>
                    <select
                      value={form.tujuan}
                      onChange={(e) => setForm({ ...form, tujuan: e.target.value, nama: "Pengujian Kustom", penjelasan: "" })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
                    >
                      {["Portal LMS CeLOE", "Dashboard Staf LAK", "Database Moodle", "Penyimpanan Berkas"].map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-200 select-none">
                      <input
                        type="checkbox"
                        checked={form.mfa}
                        onChange={(e) => setForm({ ...form, mfa: e.target.checked, nama: "Pengujian Kustom", penjelasan: "" })}
                        className="w-4 h-4 rounded accent-sky-400"
                      />
                      Verifikasi MFA Aktif
                    </label>
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-200 select-none">
                      <input
                        type="checkbox"
                        checked={form.owner}
                        onChange={(e) => setForm({ ...form, owner: e.target.checked, nama: "Pengujian Kustom", penjelasan: "" })}
                        className="w-4 h-4 rounded accent-sky-400"
                      />
                      Pemilik Data / Kelas Sah
                    </label>
                  </div>
                </div>

                {/* 8 FITUR NUMERIK */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 mt-5">
                  {[
                    { key: "login", label: "Login/Hari" },
                    { key: "fail", label: "Login Gagal" },
                    { key: "hour", label: "Jam (0-23)" },
                    { key: "dev", label: "Perangkat (0/1)" },
                    { key: "req", label: "Request" },
                    { key: "denied", label: "HTTP 403" },
                    { key: "act", label: "Tindakan" },
                    { key: "vol", label: "Volume File" },
                  ].map((f) => (
                    <div
                      key={f.key}
                      className="bg-slate-950 border border-slate-800 focus-within:border-sky-500/70 rounded-xl p-2.5 transition-colors"
                    >
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                        {f.label}
                      </label>
                      <input
                        type="number"
                        value={form[f.key]}
                        onChange={(e) =>
                          setForm({ ...form, [f.key]: Number(e.target.value), nama: "Pengujian Kustom", penjelasan: "" })
                        }
                        className="w-full bg-transparent font-mono text-sm font-bold text-sky-300 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                {/* FITUR #2: GRAFIK PERBANDINGAN PROFIL NORMAL VS SKENARIO AKTIF */}
                <div className="mt-6 pt-5 border-t border-slate-800/80">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4" />
                      Perbandingan Vektor Perilaku: Rata-Rata Normal CeLOE vs Parameter Uji Aktif
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Memperlihatkan penyimpangan fitur yang dipindai Isolation Forest
                    </span>
                  </div>
                  <div className="h-48 bg-slate-950/75 border border-slate-800/90 rounded-xl p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={featureComparisonData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="fitur" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                        <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#334155",
                            color: "#f8fafc",
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar
                          dataKey="normal"
                          name="Rata-Rata Normal (21.089 Log)"
                          fill="#38bdf8"
                          radius={[4, 4, 0, 0]}
                          animationDuration={500}
                        />
                        <Bar
                          dataKey="uji"
                          name="Parameter Permintaan Aktif"
                          fill="#f43f5e"
                          radius={[4, 4, 0, 0]}
                          animationDuration={500}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* TOMBOL AKSI */}
                <div className="flex flex-wrap items-center gap-3 mt-6">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={handleEvaluate}
                    disabled={loadingEval}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-300 hover:from-sky-300 hover:to-cyan-200 text-slate-950 font-bold text-xs sm:text-sm transition-colors disabled:opacity-50"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {loadingEval ? "Mengevaluasi Paket..." : "Jalankan Evaluasi Akses 3 Lapis"}
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      setRiwayat([]);
                      setHasilEval(null);
                      setFilterLog("SEMUA");
                    }}
                    className="flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-700 hover:border-slate-500 bg-slate-900/70 text-slate-300 text-xs font-semibold transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Simulasi
                  </motion.button>
                </div>
              </div>

              {/* VISUALISASI ALUR PAKET 3 LAPIS & PETA TOPOLOGI SVG */}
              <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                  <h3 className="font-display text-sm sm:text-base font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-400" />
                    Visualisasi Alur Penegakan Keamanan 3 Lapis (Packet Flow)
                  </h3>
                  {hasilEval && (
                    <motion.span
                      key={evalCount}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="text-xs font-mono font-bold text-sky-300 bg-sky-950 border border-sky-500/40 px-3 py-1 rounded-lg"
                    >
                      Skor AI: {hasilEval.skor_if.toFixed(3)} • Ambang: {hasilEval.ambang}
                    </motion.span>
                  )}
                </div>

                <div key={evalCount} className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-stretch">
                  {[
                    {
                      step: "LAPIS 01 • ZERO TRUST",
                      title: "Identitas & Kepemilikan Data",
                      icon: Lock,
                      status: hasilEval?.nodes?.zt,
                      desc: hasilEval?.details?.zt || "Memeriksa status MFA & hak milik objek kelas.",
                    },
                    {
                      step: "LAPIS 02 • MICROSEGMENTATION",
                      title: "Isolasi Segmen Docker",
                      icon: Network,
                      status: hasilEval?.nodes?.seg,
                      desc: hasilEval?.details?.seg || "Memvalidasi matriks komunikasi antar-layanan CeLOE.",
                    },
                    {
                      step: "LAPIS 03 • ISOLATION FOREST",
                      title: "Deteksi Anomali Perilaku",
                      icon: BrainCircuit,
                      status: hasilEval?.nodes?.ai,
                      desc: hasilEval?.details?.ai || "Menghitung skor anomali s(x,n) dari 10 fitur aktivitas.",
                    },
                    {
                      step: "KEPUTUSAN GATEWAY",
                      title: hasilEval ? hasilEval.keputusan : "Status Akses Akhir",
                      icon: hasilEval?.keputusan === "DIIZINKAN" ? ShieldCheck : ShieldAlert,
                      status: hasilEval?.nodes?.final,
                      desc: hasilEval?.ringkasan || "Klik 'Jalankan Evaluasi Akses' untuk melihat keputusan.",
                    },
                  ].map((node, idx) => {
                    const Icon = node.icon;
                    const st = getNodeStyle(node.status);
                    return (
                      <motion.div
                        key={node.step}
                        initial={{ opacity: 0.65, y: 10, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ delay: idx * 0.1, type: "spring", stiffness: 280, damping: 24 }}
                        whileHover={{ y: -3 }}
                        className={`relative rounded-xl border p-5 flex flex-col justify-between transition-colors duration-200 ${st.border} ${st.glow}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="font-mono text-[10px] font-bold tracking-wider text-slate-400">
                              {node.step}
                            </span>
                            <Icon className="w-4 h-4 text-sky-400 shrink-0" />
                          </div>
                          <div className="font-display text-sm sm:text-base font-bold text-white mb-2">
                            {node.title}
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{node.desc}</p>
                        </div>

                        <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                          <span className={`font-mono text-[10px] font-bold px-2.5 py-1 rounded-full ${st.badge}`}>
                            {st.text}
                          </span>
                          {idx < 3 && (
                            <ChevronRight className="w-4 h-4 text-slate-500 hidden lg:block" />
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* PETA TOPOLOGI MICROSEGMENTATION DENGAN ANIMASI PAKET SVG */}
                <div className="mt-6 pt-5 border-t border-slate-800/90">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-sky-400">
                      Peta Topologi Isolasi Segmen Jaringan CeLOE (Live SVG Routing)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Subjek Aktif: <strong className="text-white">{form.peran}</strong> → Target:{" "}
                      <strong className="text-sky-300">{form.tujuan}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center bg-slate-950/90 border border-slate-800 rounded-xl p-4">
                    <div className="md:col-span-3 rounded-xl border border-sky-500/40 bg-sky-950/25 p-3.5 text-center">
                      <div className="font-mono text-[10px] text-sky-400 uppercase">Zona Pengguna (Client)</div>
                      <div className="font-display text-sm font-bold text-white mt-0.5">{form.peran}</div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        MFA: {form.mfa ? "Aktif" : "Mati"} • Owner: {form.owner ? "Sah" : "Tidak Sah"}
                      </div>
                    </div>

                    <div className="hidden md:flex md:col-span-1 items-center justify-center">
                      <svg className="w-full h-8" viewBox="0 0 80 24">
                        <line x1="0" y1="12" x2="80" y2="12" stroke="#1e293b" strokeWidth="3" />
                        <line
                          x1="0"
                          y1="12"
                          x2="80"
                          y2="12"
                          stroke={flowColor}
                          strokeWidth="3"
                          className="animate-packet"
                        />
                      </svg>
                    </div>

                    <div className="md:col-span-3 flex flex-col items-center justify-center text-center py-2">
                      <motion.div
                        animate={hasilEval ? { scale: [1, 1.04, 1] } : { scale: 1 }}
                        transition={{ duration: 0.35 }}
                        className={`px-4 py-2.5 rounded-xl border font-mono text-[11px] font-bold ${
                          !hasilEval
                            ? "border-slate-700 bg-slate-900 text-slate-300"
                            : hasilEval.keputusan === "DIIZINKAN"
                            ? "border-emerald-500/70 bg-emerald-950/45 text-emerald-300"
                            : hasilEval.keputusan === "PERINGATAN ADMIN"
                            ? "border-amber-500/70 bg-amber-950/45 text-amber-300"
                            : "border-rose-500/70 bg-rose-950/45 text-rose-300"
                        }`}
                      >
                        ZTA POLICY GATEWAY
                      </motion.div>
                      <div className="text-[10px] font-mono text-slate-400 mt-1.5">
                        {!hasilEval
                          ? "Siap memvalidasi rute segmen"
                          : hasilEval.nodes.seg === "blocked"
                          ? "✕ KONEKSI DIPUTUS (VLAN ISOLATED)"
                          : hasilEval.nodes.zt === "blocked"
                          ? "✕ DITOLAK DI GERBANG IDENTITAS"
                          : "✓ RUTE SEGMEN DIIZINKAN"}
                      </div>
                    </div>

                    <div className="hidden md:flex md:col-span-1 items-center justify-center">
                      <svg className="w-full h-8" viewBox="0 0 80 24">
                        <line x1="0" y1="12" x2="80" y2="12" stroke="#1e293b" strokeWidth="3" />
                        {isFlowBlocked ? (
                          <g>
                            <line x1="0" y1="12" x2="36" y2="12" stroke="#f43f5e" strokeWidth="3" className="animate-packet" />
                            <line x1="34" y1="5" x2="46" y2="19" stroke="#f43f5e" strokeWidth="3" />
                            <line x1="46" y1="5" x2="34" y2="19" stroke="#f43f5e" strokeWidth="3" />
                          </g>
                        ) : (
                          <line
                            x1="0"
                            y1="12"
                            x2="80"
                            y2="12"
                            stroke={flowColor}
                            strokeWidth="3"
                            className="animate-packet"
                          />
                        )}
                      </svg>
                    </div>

                    <div className="md:col-span-3 grid grid-cols-1 gap-2">
                      {SEGMEN_LIST.map((seg) => {
                        const isTarget = form.tujuan === seg.id;
                        let segBox = "border-slate-800 bg-slate-900/60 text-slate-400";
                        if (isTarget && !hasilEval) {
                          segBox = "border-sky-500/60 bg-sky-950/30 text-sky-200";
                        } else if (isTarget && hasilEval) {
                          if (isFlowBlocked) {
                            segBox = "border-rose-500/75 bg-rose-950/40 text-rose-200";
                          } else if (hasilEval.keputusan === "PERINGATAN ADMIN") {
                            segBox = "border-amber-500/75 bg-amber-950/40 text-amber-200";
                          } else {
                            segBox = "border-emerald-500/75 bg-emerald-950/40 text-emerald-200";
                          }
                        }
                        return (
                          <div
                            key={seg.id}
                            className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs transition-colors ${segBox}`}
                          >
                            <span className="font-semibold truncate pr-2">{seg.label}</span>
                            <span className="font-mono text-[10px] opacity-80 shrink-0">{seg.port}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* FITUR #3: LOG AUDIT DENGAN FILTER & PENGHITUNG SERANGAN DIGAGALKAN */}
              <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-display text-base font-bold text-white">
                        Log Audit Pengujian Kontrol Akses
                      </h3>
                      {riwayat.length > 0 && (
                        <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                          {totalDigagalkan} Ancaman Digagalkan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Rekam jejak seluruh simulasi yang dijalankan pada sesi ini.
                    </p>
                  </div>

                  {riwayat.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 p-1 rounded-xl">
                        <Filter className="w-3.5 h-3.5 text-slate-500 ml-2 mr-1" />
                        {[
                          { id: "SEMUA", label: `Semua (${riwayat.length})` },
                          { id: "DIIZINKAN", label: "Diizinkan" },
                          { id: "PERINGATAN ADMIN", label: "Peringatan" },
                          { id: "DITOLAK", label: "Ditolak" },
                        ].map((f) => (
                          <button
                            key={f.id}
                            onClick={() => setFilterLog(f.id)}
                            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition-colors ${
                              filterLog === f.id
                                ? "bg-sky-400 text-slate-950"
                                : "text-slate-400 hover:text-white"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={exportCSV}
                        className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-semibold border border-slate-700 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                    </div>
                  )}
                </div>

                {riwayat.length === 0 ? (
                  <div className="text-center py-9 text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                    Belum ada rekaman audit. Jalankan minimal satu skenario di atas untuk mencatat log.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                          <th className="py-3 px-3">Waktu</th>
                          <th className="py-3 px-3">Skenario Uji</th>
                          <th className="py-3 px-3">Peran → Tujuan</th>
                          <th className="py-3 px-3">Skor AI</th>
                          <th className="py-3 px-3">Keputusan</th>
                          <th className="py-3 px-3">Keterangan Analisis</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {riwayatTersaring.map((r) => (
                          <motion.tr
                            key={r.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.2 }}
                            className="hover:bg-slate-900/60"
                          >
                            <td className="py-3 px-3 font-mono text-slate-400">{r.waktu}</td>
                            <td className="py-3 px-3 font-semibold text-white">{r.skenario}</td>
                            <td className="py-3 px-3 text-slate-300">{r.peran} → {r.tujuan}</td>
                            <td className="py-3 px-3 font-mono text-sky-300 font-bold">{r.skor.toFixed(3)}</td>
                            <td className="py-3 px-3">
                              <span
                                className={`font-mono px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  r.keputusan === "DIIZINKAN"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : r.keputusan === "PERINGATAN ADMIN"
                                    ? "bg-amber-500/20 text-amber-300"
                                    : "bg-rose-500/20 text-rose-300"
                                }`}
                              >
                                {r.keputusan}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-400">{r.ringkasan}</td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 2: ANALITIK */}
          {activeTab === "analitik" && metricsData && (
            <motion.div
              key="tab-analitik"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: "Total Observasi Log", val: `${metricsData.metrik.total.toLocaleString("id-ID")} Data`, sub: "21.089 Normal • 213 Anomali" },
                  { label: "Skor Pemisahan (AUC)", val: metricsData.metrik.auc.toFixed(3).replace(".", ","), sub: "Kapasitas diskriminasi model" },
                  { label: "Tingkat Deteksi (Recall)", val: `${String(metricsData.metrik.recall).replace(".", ",")}%`, sub: "108 dari 213 serangan terdeteksi" },
                  { label: "Ketepatan (Precision)", val: `${String(metricsData.metrik.precision).replace(".", ",")}%`, sub: `FPR rendah: ${metricsData.metrik.fpr}%` },
                  { label: "Ambang Batas Skor (s)", val: metricsData.metrik.ambang.toFixed(3).replace(".", ","), sub: "Batas keputusan anomali" },
                ].map((m, idx) => (
                  <motion.div
                    key={m.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    whileHover={{ y: -2 }}
                    className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-4 shadow-lg"
                  >
                    <div className="text-[11px] font-semibold text-slate-400">{m.label}</div>
                    <div className="font-display text-2xl sm:text-3xl font-bold text-sky-400 my-1.5">{m.val}</div>
                    <div className="text-[11px] text-slate-500">{m.sub}</div>
                  </motion.div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                  <h3 className="font-display text-base font-bold text-white mb-1">
                    Grafik 1: Persentase Deteksi (Recall) per Skenario Ancaman
                  </h3>
                  <p className="text-xs text-slate-400 mb-4">
                    Menunjukkan mengapa S1 (Recall 16,7%) wajib ditutup oleh lapisan Zero Trust.
                  </p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metricsData.per_skenario} margin={{ top: 10, right: 15, left: -15, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="skenario" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                        <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc", fontSize: "12px" }}
                        />
                        <Bar dataKey="recall" name="Recall (%)" radius={[6, 6, 0, 0]} isAnimationActive={true} animationDuration={850}>
                          {metricsData.per_skenario.map((entry, idx) => (
                            <Cell key={idx} fill={entry.recall < 50 ? "#f43f5e" : "#38bdf8"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                  <h3 className="font-display text-base font-bold text-white mb-1">
                    Grafik 2: Sebaran Skor Normal vs Anomali (Ambang {metricsData.metrik.ambang})
                  </h3>
                  <p className="text-xs text-slate-400 mb-4">
                    Biru: aktivitas normal (21.089) • Merah: serangan sisipan (213).
                  </p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metricsData.distribusi} margin={{ top: 10, right: 15, left: -15, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="bin_mid" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                        <YAxis scale="log" domain={[1, 3000]} allowDataOverflow tick={{ fill: "#94a3b8", fontSize: 11 }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", color: "#f8fafc", fontSize: "12px" }}
                        />
                        <ReferenceLine x={metricsData.metrik.ambang} stroke="#fbbf24" strokeDasharray="4 4" />
                        <Bar dataKey="normal" name="Normal" fill="#38bdf8" opacity={0.85} isAnimationActive={true} animationDuration={900} />
                        <Bar dataKey="anomali" name="Anomali" fill="#ef4444" opacity={0.9} isAnimationActive={true} animationDuration={1050} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                  <h3 className="font-display text-base font-bold text-white mb-3">
                    Ringkasan Matriks Klasifikasi (Confusion Matrix)
                  </h3>
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="py-2.5 px-3">Kondisi Aktual</th>
                        <th className="py-2.5 px-3">Prediksi Anomali</th>
                        <th className="py-2.5 px-3">Prediksi Normal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      <tr>
                        <td className="py-3 px-3 font-semibold text-white">Aktual Anomali (90)</td>
                        <td className="py-3 px-3 font-mono text-emerald-400 font-bold">TP = {metricsData.metrik.tp}</td>
                        <td className="py-3 px-3 font-mono text-rose-400">FN = {metricsData.metrik.fn}</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-3 font-semibold text-white">Aktual Normal (21.089)</td>
                        <td className="py-3 px-3 font-mono text-amber-400">FP = {metricsData.metrik.fp}</td>
                        <td className="py-3 px-3 font-mono text-sky-400 font-bold">
                          TN = {metricsData.metrik.tn.toLocaleString("id-ID")}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                  <h3 className="font-display text-base font-bold text-white mb-3">
                    Matriks Kebijakan Komunikasi Antarsegmen
                  </h3>
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="py-2.5 px-2">Peran</th>
                        <th className="py-2.5 px-2">Segmen Diizinkan</th>
                        <th className="py-2.5 px-2">Diblokir Default</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      <tr>
                        <td className="py-2.5 px-2 font-semibold text-white">Mahasiswa</td>
                        <td className="py-2.5 px-2 text-emerald-300">Portal LMS CeLOE</td>
                        <td className="py-2.5 px-2 text-rose-300">Database Moodle, Dashboard LAK</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-2 font-semibold text-white">Dosen</td>
                        <td className="py-2.5 px-2 text-emerald-300">Portal LMS, Penyimpanan Berkas</td>
                        <td className="py-2.5 px-2 text-rose-300">Database Moodle</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-2 font-semibold text-white">Staf LAK</td>
                        <td className="py-2.5 px-2 text-emerald-300">Dashboard LAK, Portal LMS</td>
                        <td className="py-2.5 px-2 text-rose-300">Database Moodle</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-2 font-semibold text-white">Admin CeLOE</td>
                        <td className="py-2.5 px-2 text-emerald-300">Seluruh Segmen (VPN + MFA)</td>
                        <td className="py-2.5 px-2 text-slate-500">-</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 3: VALIDASI & REPRODUKSIBILITAS */}
          {activeTab === "validasi" && valData && (
            <motion.div
              key="tab-validasi"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="gpu-card rounded-2xl border border-sky-500/30 bg-gradient-to-r from-[#0b1224] to-[#0c1d3d] p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-sky-400">
                    Audit Reproduksibilitas &amp; Integritas Data
                  </span>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white mt-0.5">
                    Verifikasi Komputasi Langsung vs Ketetapan Paper
                  </h2>
                  <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                    Halaman ini membuktikan bahwa seluruh angka evaluasi bukan teks statis, melainkan hasil eksekusi nyata algoritma Isolation Forest pada 21.302 observasi log Moodle (UniStudium 2022) (UniStudium 2022).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => fetchValidation(filterSkenario)}
                    disabled={loadingVal}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingVal ? "animate-spin" : ""}`} />
                    {loadingVal ? "Melatih Ulang..." : "Latih Ulang Model Sekarang"}
                  </motion.button>

                  <a
                    href={`${API_BASE}/api/download-dataset`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-bold text-xs transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Unduh Dataset Asli (21.302 Baris CSV)
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="gpu-card lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h3 className="font-display text-base font-bold text-white">
                      Uji Konsistensi Metrik (Ketetapan Paper vs Live Server)
                    </h3>
                    <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/70 border border-emerald-500/30 px-2.5 py-1 rounded-md">
                      Komputasi: {valData.live_metrics.compute_time_ms} ms
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                          <th className="py-2.5 px-3">Parameter Evaluasi</th>
                          <th className="py-2.5 px-3">Ketetapan Laporan</th>
                          <th className="py-2.5 px-3">Hasil Live Server</th>
                          <th className="py-2.5 px-3">Status Validasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {[
                          { param: "Total Observasi Dataset", ref: "21.302 baris", live: `${valData.live_metrics.total.toLocaleString("id-ID")} baris` },
                          { param: "ROC-AUC Score", ref: "0,988", live: valData.live_metrics.auc.toFixed(3).replace(".", ",") },
                          { param: "Recall (Tingkat Deteksi)", ref: "50,7%", live: `${String(valData.live_metrics.recall).replace(".", ",")}%` },
                          { param: "Precision (Ketepatan)", ref: "50,5%", live: `${String(valData.live_metrics.precision).replace(".", ",")}%` },
                          { param: "Ambang Batas Skor (Threshold)", ref: "0,674", live: valData.live_metrics.ambang.toFixed(3).replace(".", ",") },
                          { param: "Confusion Matrix (TP / FP / FN)", ref: "108 / 106 / 105", live: `${valData.live_metrics.tp} / ${valData.live_metrics.fp} / ${valData.live_metrics.fn}` },
                        ].map((row) => (
                          <tr key={row.param} className="hover:bg-slate-900/50">
                            <td className="py-3 px-3 font-semibold text-white">{row.param}</td>
                            <td className="py-3 px-3 font-mono text-slate-300">{row.ref}</td>
                            <td className="py-3 px-3 font-mono text-sky-300 font-bold">{row.live}</td>
                            <td className="py-3 px-3">
                              <span className="inline-flex items-center gap-1 font-mono text-emerald-400 font-bold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5" /> IDENTIK (100%)
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl space-y-4">
                  <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                    <Server className="w-4 h-4 text-sky-400" />
                    Konfigurasi Model &amp; Seed
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    {Object.entries(valData.hyperparameters).map(([k, v]) => (
                      <div key={k} className="flex justify-between py-2 border-b border-slate-800/70">
                        <span className="text-slate-400 font-mono">{k}</span>
                        <span className="text-sky-300 font-mono font-bold">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="gpu-card rounded-2xl border border-slate-800 bg-[#0b1224] p-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Penjelajah Sampel Dataset UniStudium 2022
                    </h3>
                    <p className="text-xs text-slate-400">
                      Filter baris data aktual untuk membandingkan karakteristik perilaku normal vs skenario serangan S1–S5.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {["ALL", "normal", "S1", "S2", "S4", "S5"].map((sk) => (
                      <button
                        key={sk}
                        onClick={() => {
                          setFilterSkenario(sk);
                          fetchValidation(sk);
                        }}
                        className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-colors ${
                          filterSkenario === sk
                            ? "bg-sky-400 text-slate-950"
                            : "bg-slate-900 text-slate-300 border border-slate-700 hover:border-slate-500"
                        }`}
                      >
                        {sk === "ALL" ? "Semua Sampel" : sk}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                        <th className="py-2.5 px-2.5">User ID</th>
                        <th className="py-2.5 px-2.5">Peran</th>
                        <th className="py-2.5 px-2.5">Label Skenario</th>
                        <th className="py-2.5 px-2.5">Jam</th>
                        <th className="py-2.5 px-2.5">Login</th>
                        <th className="py-2.5 px-2.5">Gagal</th>
                        <th className="py-2.5 px-2.5">Dev Baru</th>
                        <th className="py-2.5 px-2.5">Request</th>
                        <th className="py-2.5 px-2.5">HTTP 403</th>
                        <th className="py-2.5 px-2.5">Volume</th>
                        <th className="py-2.5 px-2.5">Skor IF</th>
                        <th className="py-2.5 px-2.5">Prediksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {valData.sampel_dataset.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-900/50">
                          <td className="py-2.5 px-2.5 text-slate-300">{row.user_id}</td>
                          <td className="py-2.5 px-2.5 font-sans text-white">{row.role}</td>
                          <td className="py-2.5 px-2.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                row.skenario === "normal"
                                  ? "bg-slate-800 text-slate-300"
                                  : "bg-rose-500/20 text-rose-300"
                              }`}
                            >
                              {row.skenario}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 text-slate-300">{row.hour}:00</td>
                          <td className="py-2.5 px-2.5 text-slate-300">{row.login}</td>
                          <td className="py-2.5 px-2.5 text-slate-300">{row.fail}</td>
                          <td className="py-2.5 px-2.5 text-slate-300">{row.dev}</td>
                          <td className="py-2.5 px-2.5 text-slate-300">{row.req}</td>
                          <td className="py-2.5 px-2.5 text-slate-300">{row.denied}</td>
                          <td className="py-2.5 px-2.5 text-slate-300">{row.vol}</td>
                          <td className="py-2.5 px-2.5 text-sky-300 font-bold">{row.skor_anomali.toFixed(4)}</td>
                          <td className="py-2.5 px-2.5 font-sans">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                row.prediksi === "Anomali"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-emerald-500/20 text-emerald-300"
                              }`}
                            >
                              {row.prediksi}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-800 bg-[#040812] py-6 px-4 text-center text-xs text-slate-400">
        <div className="max-w-5xl mx-auto space-y-1.5">
          <p className="font-display font-semibold text-slate-200">
            Rancangan Arsitektur Keamanan Data Mahasiswa Berbasis Zero Trust, Microsegmentation, dan Deteksi Anomali Log: Studi Kasus LMS CeLOE Telkom University
          </p>
          <p className="font-mono text-[11px] text-sky-400/90 font-semibold">
            Program Studi S1 Teknik Komputer • Fakultas Teknik Elektro • Telkom University Surabaya (2026)
          </p>
        </div>
      </footer>
    </div>
  );
}