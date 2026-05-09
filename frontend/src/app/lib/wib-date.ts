const WIB_TIME_ZONE = "Asia/Jakarta";

function getWibDateParts(date: Date): { year: string; month: string; day: string } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: WIB_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";

  return { year, month, day };
}

export function formatDateInputWib(date: Date): string {
  const { year, month, day } = getWibDateParts(date);
  return `${year}-${month}-${day}`;
}

export function parseDateInputWib(value: string): Date | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = new Date(`${value}T00:00:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function formatDateLabelWib(value: string, locale: string): string {
  const parsed = parseDateInputWib(value);

  if (!parsed) {
    return "Pilih tanggal";
  }

  return parsed.toLocaleDateString(locale, {
    timeZone: WIB_TIME_ZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getWibTodayInput(): string {
  return formatDateInputWib(new Date());
}

export function getWibTodayStart(): Date {
  const today = getWibTodayInput();
  return parseDateInputWib(today) ?? new Date();
}
