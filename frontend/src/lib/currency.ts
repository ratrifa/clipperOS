const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(value: number): string {
  if (!Number.isFinite(value)) {
    return rupiahFormatter.format(0);
  }

  return rupiahFormatter.format(Math.round(value));
}
