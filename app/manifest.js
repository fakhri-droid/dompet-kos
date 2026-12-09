export default function manifest() {
  return {
    name: "Dompet Anak Kos AI",
    short_name: "Dompet Kos",
    description: "Pencatat keuangan anak kos otomatis terintegrasi Google Sheets",
    start_url: "/",
    display: "standalone",
    background_color: "#f1f5f9",
    theme_color: "#059669",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml"
      }
    ]
  };
}
