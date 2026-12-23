import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { format } from "date-fns";
import { de } from "date-fns/locale";

type Day = { date: string; visitors: number };

const asDate = (key: string) => new Date(`${key}T12:00:00`);

/** Säulen für die letzten 30 Tage. Antippen oder darüberfahren zeigt den Tag mit der genauen Zahl. */
export function VisitorsPerDayChart({ days }: { days: Day[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!days.length) return null;

  const max = Math.max(1, ...days.map((d) => d.visitors));
  const found = days.findIndex((d) => d.date === selected);
  const index = found >= 0 ? found : days.length - 1;
  const current = days[index];
  const label = `${format(asDate(current.date), "EEEEEE, dd.MM.yyyy", { locale: de })}: ${current.visitors} Besucher`;

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * days.length);
    setSelected(days[Math.min(days.length - 1, Math.max(0, i))].date);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    setSelected(days[Math.min(days.length - 1, Math.max(0, index + step))].date);
  };

  return (
    <div className="mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="eyebrow text-champagne">Besucher pro Tag</h3>
        <span className="border border-champagne/40 bg-anthracite px-2.5 py-1 text-xs font-medium tabular-nums text-vanilla">{label}</span>
      </div>
      <div className="text-right text-[0.65rem] tabular-nums text-vanilla/60">{max}</div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Besucher pro Tag, letzte 30 Tage"
        aria-valuemin={1}
        aria-valuemax={days.length}
        aria-valuenow={index + 1}
        aria-valuetext={label}
        onPointerDown={pick}
        onPointerMove={pick}
        onKeyDown={onKeyDown}
        className="relative flex h-36 cursor-pointer touch-pan-y items-end border-b border-champagne/35 outline-offset-4"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-champagne/15" />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-champagne/15" />
        {days.map((d, i) => (
          <div key={d.date} className="relative flex h-full flex-1 items-end justify-center px-px">
            <div
              className={`w-full max-w-6 rounded-t-[3px] ${i === index ? "bg-vanilla" : "bg-champagne/75"}`}
              style={{ height: `${(d.visitors / max) * 100}%`, minHeight: d.visitors ? 2 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[0.65rem] tabular-nums text-vanilla/60">
        <span>{format(asDate(days[0].date), "dd.MM.")}</span>
        <span>{format(asDate(days[days.length - 1].date), "dd.MM.")}</span>
      </div>
    </div>
  );
}
