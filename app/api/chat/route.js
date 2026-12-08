import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const GOOGLE_SHEETS_WEBHOOK_URL = process.env.GOOGLE_SHEETS_WEBHOOK_URL;

export async function POST(req) {
  try {
    const body = await req.json();
    const userMessage = body.message;

    if (!userMessage) {
      return NextResponse.json({ reply: "Pesan tidak boleh kosong." }, { status: 400 });
    }

    const prompt = `
      Kamu adalah asisten pencatat keuangan anak kos yang teliti.
      Tugasmu mengekstrak semua transaksi keuangan dari pesan user: "${userMessage}".
      
      Aturan penting:
      - Jika dalam satu kalimat ada lebih dari satu transaksi (contoh: "beli galon 20rb dan nasi padang 15rb"), pisahkan menjadi beberapa item dalam array.
      - Ubah singkatan nominal menjadi angka murni: "rb" atau "k" = ribuan (x1000), "jt" = jutaan (x1000000). Contoh: "1,5jt" menjadi 1500000.
      - Tentukan apakah itu "Pemasukan" (kiriman ortu, gaji, bonus, jual barang) atau "Pengeluaran" (beli sesuatu, bayar tagihan, jajan).
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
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
                    type: Type.STRING,
                    description: "Keterangan singkat transaksi, huruf awal kapital"
                  },
                  nominal: {
                    type: Type.NUMBER,
                    description: "Nominal uang dalam angka bulat"
                  }
                },
                required: ["tipe", "kategori", "deskripsi", "nominal"]
              }
            }
          },
          required: ["transactions"]
        }
      }
    });

    const parsedData = JSON.parse(response.text);

    const sheetResponse = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsedData)
    });

    const sheetResult = await sheetResponse.json();

    if (sheetResult.status !== "success") {
      throw new Error(sheetResult.message || "Gagal menyimpan ke Google Sheets");
    }

    const formatRupiah = (angka) => {
      return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
      }).format(angka);
    };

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
      { reply: "❌ Gagal mencatat transaksi. Pastikan format pesan jelas dan koneksi internet stabil." },
      { status: 500 }
    );
  }
}