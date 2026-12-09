import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const GOOGLE_SHEETS_WEBHOOK_URL = process.env.GOOGLE_SHEETS_WEBHOOK_URL;

// ==========================================
// 1. AMBIL RIWAYAT CHAT & SALDO SAAT WEB DIBUKA
// ==========================================
export async function GET() {
  try {
    const sheetResponse = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "GET",
      cache: "no-store"
    });
    const result = await sheetResponse.json();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { status: "error", message: "Gagal memuat riwayat dari Google Sheets" },
      { status: 500 }
    );
  }
}

// ==========================================
// 2. PROSES TAMBAH ATAU HAPUS TRANSAKSI DARI CHAT
// ==========================================
export async function POST(req) {
  try {
    const body = await req.json();
    const userMessage = body.message;

    if (!userMessage) {
      return NextResponse.json({ reply: "Pesan tidak boleh kosong." }, { status: 400 });
    }

    const prompt = `
      Kamu adalah asisten pencatat keuangan anak kos yang cerdas.
      Analisis pesan user berikut: "${userMessage}".

      Tentukan apakah user ingin:
      1. "add": Mencatat pemasukan atau pengeluaran baru (contoh: "Beli galon 20rb", "Dapet transferan 1,5jt").
      2. "delete": Menghapus atau membatalkan transaksi yang sudah tercatat (contoh: "Hapus transaksi terakhir", "Batalkan beli galon tadi", "Hapus yang 1,5jt").

      Aturan jika action = "add":
      - Ekstrak semua transaksi ke array "transactions". Jika ada lebih dari satu, pisahkan.
      - Ubah singkatan nominal menjadi angka murni: "rb" atau "k" = ribuan (x1000), "jt" = jutaan (x1000000).

      Aturan jika action = "delete":
      - Isi "deleteKeyword" dengan kata kunci nama barang/transaksi (misal: "galon", "transferan").
      - Jika user menyebut nominal uang (misal: "hapus yang 1,5jt" atau "hapus 20rb"), ubah nominal tersebut menjadi angka murni dalam bentuk teks (misal: "1500000" atau "20000").
      - Jika user hanya bilang "hapus transaksi terakhir" atau "batalkan yang barusan", kosongkan "deleteKeyword" (string kosong "").
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: {
              type: Type.STRING,
              enum: ["add", "delete"],
              description: "Jenis aksi: menambah atau menghapus transaksi"
            },
            deleteKeyword: {
              type: Type.STRING,
              description: "Kata kunci atau nominal angka transaksi yang akan dihapus (kosongkan jika menghapus transaksi terakhir)"
            },
            transactions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  tipe: {
                    type: Type.STRING,
                    enum: ["Pemasukan", "Pengeluaran"]
                  },
                  kategori: {
                    type: Type.STRING,
                    enum: [
                      "Makan & Minum",
                      "Kos & Listrik",
                      "Transportasi",
                      "Kuota/Internet",
                      "Hiburan/Nongkrong",
                      "Kiriman/Gaji",
                      "Lainnya"
                    ]
                  },
                  deskripsi: {
                    type: Type.STRING
                  },
                  nominal: {
                    type: Type.NUMBER
                  }
                },
                required: ["tipe", "kategori", "deskripsi", "nominal"]
              }
            }
          },
          required: ["action"]
        }
      }
    });

    const parsedData = JSON.parse(response.text);

    const formatRupiah = (angka) => {
      return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
      }).format(angka);
    };

    // JALUR 1: PROSES HAPUS TRANSAKSI
    if (parsedData.action === "delete") {
      const sheetResponse = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          keyword: parsedData.deleteKeyword || ""
        })
      });

      const sheetResult = await sheetResponse.json();

      if (sheetResult.status === "not_found") {
        return NextResponse.json({ reply: `⚠️ ${sheetResult.message}` });
      }

      if (sheetResult.status !== "deleted") {
        throw new Error(sheetResult.message || "Gagal menghapus data");
      }

      const item = sheetResult.deleted_item;
      const replyDelete =
        `🗑️ Berhasil dihapus: ${item.tipe} ${formatRupiah(item.nominal)} [${item.kategori} - ${item.deskripsi}].\n\n` +
        `💰 Sisa saldo bulan ini: ${formatRupiah(sheetResult.sisa_saldo)}`;

      return NextResponse.json({ reply: replyDelete });
    }

    // JALUR 2: PROSES TAMBAH TRANSAKSI BARU
    const sheetResponse = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        transactions: parsedData.transactions
      })
    });

    const sheetResult = await sheetResponse.json();

    if (sheetResult.status !== "success") {
      throw new Error(sheetResult.message || "Gagal menyimpan ke Google Sheets");
    }

    const daftarTercatat = parsedData.transactions
      .map(
        (item) =>
          `✅ Tercatat: ${item.tipe} ${formatRupiah(item.nominal)} [${item.kategori} - ${item.deskripsi}].`
      )
      .join("\n");

    const finalReply = `${daftarTercatat}\n\n💰 Sisa saldo bulan ini: ${formatRupiah(sheetResult.sisa_saldo)}`;

    return NextResponse.json({ reply: finalReply });

  } catch (error) {
    console.error("Detail Error:", error);
    return NextResponse.json(
      { reply: "❌ Gagal memproses permintaan. Pastikan format pesan jelas dan koneksi internet stabil." },
      { status: 500 }
    );
  }
}
