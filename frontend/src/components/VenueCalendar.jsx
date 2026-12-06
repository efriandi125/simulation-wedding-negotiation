import { useMemo, useState } from "react";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function toIsoDate(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export default function VenueCalendar({
  bookedDates = [],
  pendingDates = [],
  selectedDate = "",
  onSelectDate,
  compact = false,
}) {
  const todayIso = useMemo(() => {
    const now = new Date();
    return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const initialCursor = useMemo(() => {
    if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      const [y, m] = selectedDate.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, []);

  const [cursor, setCursor] = useState(initialCursor);

  const lockedSet = useMemo(() => new Set(bookedDates), [bookedDates]);
  const pendingSet = useMemo(() => new Set(pendingDates), [pendingDates]);

  const cells = useMemo(() => {
    const firstDay = new Date(cursor.year, cursor.month, 1);
    // Konversi Minggu=0..Sabtu=6 menjadi Senin=0..Minggu=6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();

    const list = [];
    for (let i = 0; i < startOffset; i += 1) {
      list.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = toIsoDate(cursor.year, cursor.month, day);
      list.push({
        day,
        iso,
        isPast: iso < todayIso,
        isLocked: lockedSet.has(iso),
        isPending: pendingSet.has(iso),
        isSelected: selectedDate === iso,
      });
    }
    return list;
  }, [cursor, todayIso, lockedSet, pendingSet, selectedDate]);

  const prevMonth = () => {
    setCursor((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const nextMonth = () => {
    setCursor((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={prevMonth}
          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          ←
        </button>
        <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
          {MONTH_NAMES[cursor.month]} {cursor.year}
        </span>
        <button
          type="button"
          onClick={nextMonth}
          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          →
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {DAY_HEADERS.map((d) => (
          <div
            key={d}
            className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 py-1"
          >
            {d}
          </div>
        ))}

        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-8" />;
          }

          const disabled = cell.isPast || cell.isLocked || cell.isPending || !onSelectDate;
          let cellClasses =
            "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80 hover:border-blue-500";

          if (cell.isLocked) {
            cellClasses =
              "bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800 line-through cursor-not-allowed";
          } else if (cell.isPending) {
            cellClasses =
              "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 line-through cursor-not-allowed";
          } else if (cell.isPast) {
            cellClasses =
              "bg-slate-100/70 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 border border-transparent cursor-not-allowed";
          } else if (cell.isSelected) {
            cellClasses =
              "bg-blue-600 text-white border border-blue-600 font-bold shadow-sm";
          }

          const titleText = cell.isLocked
            ? `${cell.iso}: Terkunci (Sudah Dibayar DP / Lunas)`
            : cell.isPending
            ? `${cell.iso}: Terkunci — Menunggu Pembayaran (terbuka kembali jika dibatalkan)`
            : cell.isPast
            ? `${cell.iso}: Tanggal sudah lewat`
            : `${cell.iso}: Tersedia`;

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={disabled}
              title={titleText}
              onClick={() => onSelectDate?.(cell.iso)}
              className={`${
                compact ? "h-8 text-xs" : "h-9 text-xs"
              } rounded-lg font-medium transition flex items-center justify-center relative ${cellClasses} ${
                !disabled ? "cursor-pointer" : ""
              }`}
            >
              <span>{cell.day}</span>
              {(cell.isLocked || cell.isPending) && (
                <span className="absolute bottom-0.5 right-1 text-[8px] font-bold">
                  🔒
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600" />
          Tersedia
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-200 dark:bg-red-900 border border-red-400" />
          Terkunci (DP / Lunas)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-100 dark:bg-amber-900 border border-amber-400" />
          Terkunci (Menunggu Bayar)
        </span>
      </div>
    </div>
  );
}
