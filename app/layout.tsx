import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dompet Anak Kos AI",
  description: "Pencatat keuangan anak kos terintegrasi Google Sheets",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Dompet Kos",
  },
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="bg-slate-200 antialiased">{children}</body>
    </html>
  );
}
