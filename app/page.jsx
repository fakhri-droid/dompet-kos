"use client";
import { useState, useRef, useEffect } from "react";

export default function Home() {
  const [messages, setMessages] = useState([
    {
      sender: "bot",
      text: "Halo! 👋 Catat pemasukan atau pengeluaran kosmu di sini.\n\nContoh:\n• \"Dapet transferan ortu 1,5jt\"\n• \"Beli galon 20rb sama nasi goreng 15rb\""
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const textToSend = input;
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
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "⚠️ Gagal terhubung ke server aplikasi." }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex flex-col h-screen max-w-md mx-auto bg-slate-100 shadow-xl">
      {/* Header Atas */}
      <header className="bg-emerald-600 text-white px-4 py-3.5 flex items-center justify-between shadow">
        <div>
          <h1 className="font-bold text-base">Dompet Anak Kos AI</h1>
          <p className="text-xs text-emerald-100">Auto-Sync Google Sheets</p>
        </div>
       <a
          href="https://docs.google.com/spreadsheets/d/1ycXQ_WPM0c6_aBBjWr5dQwS-ZIXCL2xuXt2W69sGnuU/edit?gid=1849573449#gid=1849573449"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-emerald-700 hover:bg-emerald-800 text-xs font-medium px-3 py-1.5 rounded-lg transition"
        >
          📊 Lihat Grafik
        </a>
      </header>

      {/* Area Riwayat Chat */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-line shadow-sm ${
                msg.sender === "user"
                  ? "bg-emerald-600 text-white rounded-br-none"
                  : "bg-white text-slate-800 border border-slate-200 rounded-bl-none"
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white text-slate-400 border border-slate-200 px-4 py-2 rounded-2xl text-xs italic">
              Sedang menghitung & mencatat ke Sheets...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Kotak Input Pesan */}
      <form
        onSubmit={handleSend}
        className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ketik catatan keuangan..."
          className="flex-1 bg-slate-100 text-slate-800 text-sm rounded-full px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-5 py-2.5 rounded-full transition disabled:opacity-50"
        >
          Kirim
        </button>
      </form>
    </main>
  );
}
