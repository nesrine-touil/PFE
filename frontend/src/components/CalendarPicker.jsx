import { useState, useRef, useEffect } from "react";
import { DayPicker } from "react-day-picker";
import { format, parse, isValid } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import "react-day-picker/dist/style.css";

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
    if (day) {
      onChange(format(day, "yyyy-MM-dd"));
    }
    setOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      {label && (
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{label}</label>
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
        <div className="absolute top-full left-0 mt-2 z-50 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-xl dark:shadow-2xl dark:shadow-black/30 p-3 animate-in fade-in slide-in-from-top-1" data-testid="calendar-popover">
          <DayPicker
            mode="single"
            selected={selected}
            onSelect={handleSelect}
            defaultMonth={selected || new Date()}
            locale={fr}
            showOutsideDays
            classNames={{
              months: "flex flex-col",
              month: "space-y-3",
              caption: "flex justify-center relative items-center h-10",
              caption_label: "text-sm font-semibold text-gray-900 dark:text-slate-100",
              nav: "flex items-center gap-1",
              nav_button: "h-7 w-7 bg-transparent hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center text-gray-600 dark:text-slate-300 transition-colors",
              nav_button_previous: "absolute left-1",
              nav_button_next: "absolute right-1",
              table: "w-full border-collapse",
              head_row: "flex",
              head_cell: "text-gray-400 dark:text-slate-500 rounded-md w-9 font-medium text-[11px] uppercase",
              row: "flex w-full mt-1",
              cell: "text-center text-sm relative p-0 focus-within:relative",
              day: "h-9 w-9 p-0 font-normal rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors text-gray-700 dark:text-slate-300 flex items-center justify-center",
              day_selected: "bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 font-semibold",
              day_today: "font-bold text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-300 dark:ring-indigo-600 rounded-lg",
              day_outside: "text-gray-300 dark:text-slate-600 opacity-50",
              day_disabled: "text-gray-300 dark:text-slate-700",
            }}
          />
        </div>
      )}
    </div>
  );
}

export default CalendarPicker;
