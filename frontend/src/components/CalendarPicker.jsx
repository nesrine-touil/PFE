import { useState, useRef, useEffect } from "react";
import { DayPicker } from "react-day-picker";
import { format, parse, isValid } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

function CalendarPicker({ value, onChange, label, testId = "input-date" }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selected = value ? parse(value, "yyyy-MM-dd", new Date()) : undefined;
  const displayValue = selected && isValid(selected) ? format(selected, "dd/MM/yyyy") : "";

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
      return () => document.removeEventListener("mousedown", handleOutside);
    }
  }, [open]);

  const handleSelect = (day) => {
    if (day) onChange(format(day, "yyyy-MM-dd"));
    setOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      {label && (
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
          {label}
        </label>
      )}

      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="h-11 flex items-center gap-2 px-3.5 w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
        data-testid={testId}
      >
        <CalendarDays className="w-4 h-4 text-indigo-500 dark:text-indigo-400 flex-shrink-0" />
        <span className={displayValue ? "font-medium" : "text-gray-400 dark:text-slate-500"}>
          {displayValue || "DD/MM/YYYY"}
        </span>
      </button>

      {open && (
        <div
          className="absolute top-full left-0 mt-2 z-[200] rounded-xl shadow-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 overflow-visible"
          style={{ minWidth: "316px" }}
          data-testid="calendar-popover"
        >
          <DayPicker
            mode="single"
            selected={selected}
            onSelect={handleSelect}
            defaultMonth={selected || new Date()}
            locale={fr}
            showOutsideDays
            components={{
              PreviousMonthButton: ({ children: _c, ...props }) => (
                <button
                  {...props}
                  className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              ),
              NextMonthButton: ({ children: _c, ...props }) => (
                <button
                  {...props}
                  className="absolute right-0 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              ),
            }}
            classNames={{
              /* ── Containers ───────────────────────────────────────────── */
              root: "w-full select-none",
              months: "w-full",
              month: "w-full space-y-3",

              /* ── Caption (month + year label) ─────────────────────────── */
              month_caption:
                "relative flex items-center justify-center h-9 mb-1",
              caption_label:
                "text-sm font-semibold text-gray-900 dark:text-slate-100 capitalize",
              nav: "absolute inset-x-0 top-0 h-9 pointer-events-none [&>*]:pointer-events-auto",

              /* ── Grid ─────────────────────────────────────────────────── */
              month_grid: "w-full border-collapse table-fixed",

              /* ── Weekday headers ──────────────────────────────────────── */
              weekdays: "",
              weekday:
                "text-[11px] font-medium uppercase text-gray-400 dark:text-slate-500 text-center pb-2",

              /* ── Day cells ────────────────────────────────────────────── */
              week: "",
              day: "p-0 text-center align-middle",

              /* ── Day button (the clickable element inside each cell) ───── */
              day_button:
                "mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-sm font-normal text-gray-700 dark:text-slate-300 transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-900/30 cursor-pointer",

              /* ── Modifier classes applied to <td> ─────────────────────── */
              /* selected: indigo filled button */
              selected:
                "[&>button]:bg-indigo-600 [&>button]:text-white [&>button]:font-semibold [&>button]:hover:bg-indigo-700 dark:[&>button]:bg-indigo-500 dark:[&>button]:hover:bg-indigo-600",

              /* today: subtle ring (selected bg overrides text color naturally) */
              today:
                "[&>button]:ring-1 [&>button]:ring-inset [&>button]:ring-indigo-400 [&>button]:font-bold dark:[&>button]:ring-indigo-500",

              /* outside days: muted */
              outside: "opacity-40",

              /* disabled */
              disabled: "opacity-25 [&>button]:cursor-not-allowed",

              /* hidden */
              hidden: "invisible",
            }}
          />
        </div>
      )}
    </div>
  );
}

export default CalendarPicker;
