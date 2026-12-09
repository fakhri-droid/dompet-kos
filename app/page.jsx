"use client";
import { useState, useRef, useEffect } from "react";

export default function Home() {
  const defaultWelcome = [
    {
      sender: "bot",
      text: "Halo! 👋 Catat pemasukan atau pengeluaran kosmu di sini.\n\nContoh:\n• \"Dapet kiriman ortu 1,5jt\"\n• \"Beli galon 20rb sama nasi padang 15rb\"\n• \"Hapus transaksi terakhir\""
    }
  ];

  // State Utama (Dark Mode aktif secara default)
  const [activeTab, setActiveTab] = useState("chat"); // "chat" | "summary"
  const [darkMode, setDarkMode] = useState(true);
  const [hideBalance, setHideBalance] = useState(false);

  // State Data Keuangan
  const [messages, setMessages] = useState(defaultWelcome);
  const [summary, setSummary] = useState({
    pemasukan: 0,
    pengeluaran: 0,
    sisaSaldo: 0,
    categories: [],
    history: []
  });

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(true);
  const bottomRef = useRef(null);

  const formatRupiah = (angka) => {
    if (angka === null || angka === undefined || isNaN(angka)) return "Rp 0";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(angka);
  };

  // Fungsi sinkronisasi data penuh dari Google Sheets
  const fetchSheetData = async (updateChatHistory = false) => {
    try {
      const res = await fetch("/api/chat");
      const data = await res.json();

      if (data.status === "success") {
        const newSummary = {
          pemasukan: data.total_pemasukan || 0,
          pengeluaran: data.total_pengeluaran || 0,
          sisaSaldo: data.sisa_saldo || 0,
          categories: data.categories || [],
          history: data.history || []
        };
        setSummary(newSummary);
        localStorage.setItem("dompet_kos_summary", JSON.stringify(newSummary));

        if (updateChatHistory && data.history && data.history.length > 0) {
          const reconstructed = [
            defaultWelcome[0],
            ...data.history.map((item) => ({
              sender: "bot",
              text: `📌 [${item.tanggal.slice(5, 16)}] ${item.tipe}: ${formatRupiah(item.nominal)}\nKategori: ${item.kategori} (${item.deskripsi})`
            }))
          ];
          setMessages(reconstructed);
          localStorage.setItem("dompet_kos_chat", JSON.stringify(reconstructed));
        }
      }
    } catch (err) {
      console.error("Gagal sinkronisasi:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Muat preferensi tema, cache lokal, & sinkronkan saat pertama dibuka
  useEffect(() => {
    const savedTheme = localStorage.getItem("dompet_kos_dark");
    if (savedTheme !== null) {
      setDarkMode(savedTheme === "true");
    } else {
      setDarkMode(true);
    }

    const savedChat = localStorage.getItem("dompet_kos_chat");
    const savedSummary = localStorage.getItem("dompet_kos_summary");

    if (savedChat) setMessages(JSON.parse(savedChat));
    if (savedSummary) setSummary(JSON.parse(savedSummary));

    fetchSheetData(true);
  }, []);

  useEffect(() => {
    if (messages.length > 1) {
      localStorage.setItem("dompet_kos_chat", JSON.stringify(messages));
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeTab]);

  const toggleDarkMode = () => {
    const nextMode = !darkMode;
    setDarkMode(nextMode);
    localStorage.setItem("dompet_kos_dark", String(nextMode));
  };

  const sendMessageText = async (textToSend) => {
    if (!textToSend.trim() || isLoading) return;

    setMessages((prev) => [...prev, { sender: "user", text: textToSend }]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: textToSend })
      });

      const data = await response.json();
      setMessages((prev) => [...prev, { sender: "bot", text: data.reply }]);

      // Perbarui ringkasan saldo & grafik secara otomatis setelah mencatat/menghapus
      await fetchSheetData(false);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "⚠️ Gagal terhubung ke server aplikasi." }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    sendMessageText(input);
  };

  // Hitung persentase sisa budget untuk bilah progres
  const budgetPercent =
    summary.pemasukan > 0
      ? Math.max(0, Math.min(100, Math.round((summary.sisaSaldo / summary.pemasukan) * 100)))
      : 0;

  const quickChips = [
    { label: "🍱 Makan 15rb", text: "Makan 15rb" },
    { label: "💧 Galon 20rb", text: "Beli galon 20rb" },
    { label: "☕ Kopi 10rb", text: "Beli kopi 10rb" },
    { label: "🗑️ Hapus Terakhir", text: "Hapus transaksi terakhir" }
  ];

  const categoryColors = [
    "bg-emerald-500",
    "bg-amber-500",
    "bg-sky-500",
    "bg-purple-500",
    "bg-rose-500",
    "bg-slate-400"
  ];

  return (
    <main
      className={`flex flex-col h-[100dvh] w-full max-w-md mx-auto shadow-2xl overflow-hidden transition-colors duration-300 ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-800"
      }`}
    >
      {/* =======================================================
          BAGIAN ATAS: HEADER + FLOATING WALLET CARD
         ======================================================= */}
      <div
        className={`pt-4 pb-5 px-4 rounded-b-3xl shadow-lg shrink-0 transition-colors ${
          darkMode
            ? "bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 border-b border-emerald-500/20"
            : "bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-700 text-white"
        }`}
      >
        {/* Baris Judul & Kontrol (Dark Mode + Google Sheets) */}
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/20 backdrop-blur-sm flex items-center justify-center text-base shadow-inner">
              💳
            </div>
            <div>
              <h1 className="font-bold text-sm tracking-tight text-white flex items-center gap-1.5">
                Dompet Kos AI
                {isSyncing && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                )}
              </h1>
              <p className="text-[11px] text-emerald-300/75">Auto-Sync Google Sheets</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Sakelar Dark/Light Mode */}
            <button
              onClick={toggleDarkMode}
              title="Ganti Tema Terang/Gelap"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs transition active:scale-95"
            >
              {darkMode ? "☀️" : "🌙"}
            </button>

            {/* Pintasan ke Google Sheets */}
            <a
              href="https://docs.google.com/spreadsheets/d/1ycXQ_WPM0c6_aBBjWr5dQwS-ZIXCL2xuXt2W69sGnuU/edit?gid=1849573449#gid=1849573449"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs font-medium transition active:scale-95 flex items-center gap-1"
            >
              <span>📊</span>
              <span>Sheets</span>
            </a>
          </div>
        </div>

        {/* Kartu Saldo Melayang (Glassmorphism OLED) */}
        <div
          className={`p-4 rounded-2xl backdrop-blur-md border transition-all ${
            darkMode
              ? "bg-slate-900/90 border-emerald-500/25 shadow-lg shadow-emerald-950/60"
              : "bg-white/15 border-white/25 shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-emerald-200/90 font-medium">Sisa Saldo Bulan Ini</span>
            <button
              onClick={() => setHideBalance(!hideBalance)}
              className="text-[11px] text-emerald-200 hover:text-white px-2.5 py-0.5 rounded-lg bg-black/25 border border-white/5 transition"
            >
              {hideBalance ? "👁️ Tampilkan" : "🙈 Sembunyikan"}
            </button>
          </div>

          <div className="text-2xl font-extrabold tracking-tight text-white mt-1">
            {hideBalance ? "Rp •••••••" : formatRupiah(summary.sisaSaldo)}
          </div>

          {/* Bilah Progres Anggaran */}
          <div className="mt-3">
            <div className="flex justify-between text-[10px] text-emerald-200/80 mb-1">
              <span>Sisa Anggaran</span>
              <span className="font-semibold text-emerald-300">{budgetPercent}% tersisa</span>
            </div>
            <div className="w-full h-1.5 bg-black/35 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  budgetPercent > 40
                    ? "bg-emerald-400"
                    : budgetPercent > 15
                    ? "bg-amber-400"
                    : "bg-rose-400"
                }`}
                style={{ width: `${budgetPercent}%` }}
              />
            </div>
          </div>

          {/* Mini Indikator Pemasukan vs Pengeluaran */}
          <div className="grid grid-cols-2 gap-2 mt-3.5 pt-3 border-t border-white/10 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold">
                ↓
              </span>
              <div>
                <p className="text-[10px] text-slate-400">Pemasukan</p>
                <p className="font-semibold text-white">
                  {hideBalance ? "••••••" : formatRupiah(summary.pemasukan)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-rose-500/20 text-rose-300 flex items-center justify-center font-bold">
                ↑
              </span>
              <div>
                <p className="text-[10px] text-slate-400">Pengeluaran</p>
                <p className="font-semibold text-white">
                  {hideBalance ? "••••••" : formatRupiah(summary.pengeluaran)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =======================================================
          KONTEN TENGAH: TAB 1 (CHAT AI) ATAU TAB 2 (RINGKASAN)
         ======================================================= */}
      {activeTab === "chat" ? (
        <>
          {/* Area Riwayat Percakapan */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scroll-smooth">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-line shadow-sm ${
                    msg.sender === "user"
                      ? "bg-emerald-600 text-white rounded-br-none"
                      : darkMode
                      ? "bg-slate-900 text-slate-200 border border-slate-800 rounded-bl-none"
                      : "bg-white text-slate-800 border border-slate-200/80 rounded-bl-none"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div
                  className={`px-4 py-2 rounded-2xl text-xs italic border ${
                    darkMode
                      ? "bg-slate-900 text-slate-400 border-slate-800"
                      : "bg-white text-slate-400 border-slate-200"
                  }`}
                >
                  Sedang memproses & sinkronisasi...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Action Chips + Kotak Input */}
          <div
            className={`pt-2 pb-2 px-3 border-t shrink-0 ${
              darkMode ? "bg-slate-900/95 border-slate-800" : "bg-white border-slate-200/80"
            }`}
          >
            {/* Deretan Tombol Cepat */}
            <div className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar">
              {quickChips.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isLoading}
                  onClick={() => sendMessageText(chip.text)}
                  className={`shrink-0 text-xs px-3 py-1.5 rounded-full border font-medium transition active:scale-95 disabled:opacity-50 ${
                    darkMode
                      ? "bg-slate-800/90 border-slate-700 text-emerald-400 hover:bg-slate-700"
                      : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Form Input Chat */}
            <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ketik catatan pengeluaran/pemasukan..."
                className={`flex-1 text-sm rounded-full px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition ${
                  darkMode
                    ? "bg-slate-800 text-white placeholder-slate-400 border border-slate-700/80"
                    : "bg-slate-100 text-slate-800 placeholder-slate-400"
                }`}
              />
              <button
                type="submit"
                disabled={isLoading}
                className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition shadow-md shadow-emerald-600/25 disabled:opacity-50"
              >
                Kirim
              </button>
            </form>
          </div>
        </>
      ) : (
        /* TAB 2: RINGKASAN PENGELUARAN & TRANSAKSI TERBARU */
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Kartu Distribusi Kategori */}
          <div
            className={`p-4 rounded-2xl border shadow-sm ${
              darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200/80"
            }`}
          >
            <h2 className="font-bold text-sm mb-3 flex items-center justify-between">
              <span>Pengeluaran per Kategori</span>
              <span className="text-xs font-normal text-emerald-400">Bulan Ini</span>
            </h2>

            {summary.categories.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada data kategori bulan ini.
              </p>
            ) : (
              <div className="space-y-3">
                {summary.categories.map((cat, idx) => {
                  const pct =
                    summary.pengeluaran > 0
                      ? Math.round((cat.total / summary.pengeluaran) * 100)
                      : 0;
                  return (
                    <div key={idx}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">{cat.nama}</span>
                        <span className="text-slate-400">
                          {formatRupiah(cat.total)} ({pct}%)
                        </span>
                      </div>
                      <div
                        className={`w-full h-2 rounded-full overflow-hidden ${
                          darkMode ? "bg-slate-800" : "bg-slate-100"
                        }`}
                      >
                        <div
                          className={`h-full rounded-full ${
                            categoryColors[idx % categoryColors.length]
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Kartu Daftar 10 Transaksi Terakhir */}
          <div
            className={`p-4 rounded-2xl border shadow-sm ${
              darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200/80"
            }`}
          >
            <h2 className="font-bold text-sm mb-3">Transaksi Terbaru</h2>
            {summary.history.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">Belum ada transaksi tercatat.</p>
            ) : (
              <div className="space-y-2.5">
                {[...summary.history]
                  .reverse()
                  .slice(0, 10)
                  .map((item, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between p-2.5 rounded-xl border text-xs ${
                        darkMode
                          ? "bg-slate-950/70 border-slate-800/80"
                          : "bg-slate-50 border-slate-100"
                      }`}
                    >
                      <div>
                        <p className="font-semibold">{item.deskripsi}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {item.kategori} • {item.tanggal.slice(5, 16)}
                        </p>
                      </div>
                      <span
                        className={`font-bold ${
                          item.tipe === "Pemasukan" ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {item.tipe === "Pemasukan" ? "+" : "-"}
                        {formatRupiah(item.nominal)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =======================================================
          NAVIGASI TAB BAWAH (BOTTOM NAVIGATION BAR)
         ======================================================= */}
      <nav
        className={`grid grid-cols-2 border-t text-xs font-semibold shrink-0 pb-safe ${
          darkMode
            ? "bg-slate-900 border-slate-800 text-slate-400"
            : "bg-white border-slate-200 text-slate-500"
        }`}
      >
        <button
          onClick={() => setActiveTab("chat")}
          className={`py-2.5 flex flex-col items-center gap-0.5 transition ${
            activeTab === "chat"
              ? "text-emerald-400 border-t-2 border-emerald-400"
              : "hover:text-emerald-400"
          }`}
        >
          <span className="text-base">💬</span>
          <span>Catat AI</span>
        </button>

        <button
          onClick={() => setActiveTab("summary")}
          className={`py-2.5 flex flex-col items-center gap-0.5 transition ${
            activeTab === "summary"
              ? "text-emerald-400 border-t-2 border-emerald-400"
              : "hover:text-emerald-400"
          }`}
        >
          <span className="text-base">📈</span>
          <span>Ringkasan</span>
        </button>
      </nav>
    </main>
  );
}
