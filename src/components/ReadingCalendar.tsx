import { useMemo, useState } from "react";
import type { Book, ReadingSession } from "@/lib/types";
import { formatDateISO, formatDuration, todayISO, unitLabel } from "@/lib/store";

interface ReadingCalendarProps {
  sessions: ReadingSession[];
  books: Book[];
  onOpenBook: (bookId: string) => void;
}

const DOW = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"];

function isoOf(y: number, m: number, d: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

/** Racha: días consecutivos con lectura, contando desde hoy (o ayer si hoy aún no leyó). */
function calcStreak(byDay: Map<string, number>): number {
  let streak = 0;
  const cursor = new Date();
  if (!byDay.has(todayISO())) cursor.setDate(cursor.getDate() - 1);
  while (true) {
    const key = isoOf(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    if (!byDay.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export default function ReadingCalendar({ sessions, books, onOpenBook }: ReadingCalendarProps) {
  const today = todayISO();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState(today);

  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) map.set(s.date, (map.get(s.date) ?? 0) + s.seconds);
    return map;
  }, [sessions]);

  const days = useMemo(() => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const first = new Date(y, m, 1);
    // Lunes = 0 … Domingo = 6
    const lead = (first.getDay() + 6) % 7;
    const cells: { iso: string; day: number; inMonth: boolean; seconds: number }[] = [];
    for (let i = lead - 1; i >= 0; i--) {
      const d = new Date(y, m, 1 - (lead - i));
      const iso = isoOf(d.getFullYear(), d.getMonth(), d.getDate());
      cells.push({ iso, day: d.getDate(), inMonth: false, seconds: byDay.get(iso) ?? 0 });
    }
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = isoOf(y, m, day);
      cells.push({ iso, day, inMonth: true, seconds: byDay.get(iso) ?? 0 });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].iso;
      const [ly, lm, ld] = last.split("-").map(Number);
      const d = new Date(ly, lm - 1, ld + 1);
      const iso = isoOf(d.getFullYear(), d.getMonth(), d.getDate());
      cells.push({ iso, day: d.getDate(), inMonth: false, seconds: byDay.get(iso) ?? 0 });
    }
    return cells;
  }, [cursor, byDay]);

  const monthSessions = useMemo(() => {
    const prefix = isoOf(cursor.getFullYear(), cursor.getMonth(), 1).slice(0, 7);
    return sessions.filter((s) => s.date.startsWith(prefix));
  }, [sessions, cursor]);

  const monthSeconds = monthSessions.reduce((a, s) => a + s.seconds, 0);
  const monthDays = new Set(monthSessions.map((s) => s.date)).size;
  const bestDaySeconds = useMemo(() => {
    let best = 0;
    const perDay = new Map<string, number>();
    for (const s of monthSessions) perDay.set(s.date, (perDay.get(s.date) ?? 0) + s.seconds);
    for (const v of perDay.values()) best = Math.max(best, v);
    return best;
  }, [monthSessions]);
  const maxDaySeconds = Math.max(1800, ...days.filter((d) => d.inMonth).map((d) => d.seconds), 1);
  const streak = useMemo(() => calcStreak(byDay), [byDay]);

  const selectedSessions = useMemo(
    () => sessions.filter((s) => s.date === selected).sort((a, b) => b.seconds - a.seconds),
    [sessions, selected],
  );
  const selectedSeconds = selectedSessions.reduce((a, s) => a + s.seconds, 0);

  const rawMonthLabel = cursor.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1);

  return (
    <>
      <h2 className="exl-section-title">Tu calendario de lectura</h2>
      <p className="exl-section-sub">
        Cada día se tiñe según lo que leíste. Tocá un día para ver las sesiones de esa fecha.
      </p>
      <section className="exl-cal-wrap" aria-label="Calendario de lectura">
        <div>
          <div className="exl-cal-head">
            <button
              type="button"
              className="exl-cal-nav"
              aria-label="Mes anterior"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            >
              ‹
            </button>
            <h3>{monthLabel}</h3>
            <button
              type="button"
              className="exl-cal-nav"
              aria-label="Mes siguiente"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            >
              ›
            </button>
            <button
              type="button"
              className="exl-btn exl-btn-ghost exl-btn-sm"
              onClick={() => {
                const d = new Date();
                setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
                setSelected(todayISO());
              }}
            >
              Hoy
            </button>
          </div>

          <div className="exl-cal-grid">
            {DOW.map((d) => (
              <div key={d} className="exl-cal-dow">{d}</div>
            ))}
            {days.map((cell) => (
              <button
                key={cell.iso}
                type="button"
                className={`exl-day${cell.inMonth ? "" : " out"}${cell.iso === selected ? " selected" : ""}${cell.iso === today ? " today" : ""}`}
                onClick={() => setSelected(cell.iso)}
                aria-label={`${formatDateISO(cell.iso)}${cell.seconds ? `, ${formatDuration(cell.seconds)} de lectura` : ", sin lectura"}`}
                aria-pressed={cell.iso === selected}
              >
                <span className="dnum">{cell.day}</span>
                {cell.seconds > 0 && <span className="dmin">{formatDuration(cell.seconds)}</span>}
                {cell.seconds > 0 && (
                  <span className="heat">
                    <i style={{ width: `${Math.min(100, (cell.seconds / maxDaySeconds) * 100)}%` }} />
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="exl-kpis">
            <span className="exl-kpi">Días leyendo este mes<b>{monthDays}</b></span>
            <span className="exl-kpi">Tiempo este mes<b>{formatDuration(monthSeconds)}</b></span>
            <span className="exl-kpi">Tu mejor día<b>{formatDuration(bestDaySeconds)}</b></span>
            <span className="exl-kpi">Racha actual<b>{streak} día{streak === 1 ? "" : "s"}</b></span>
          </div>
        </div>

        <aside className="exl-cal-side" aria-label={`Detalle del día ${formatDateISO(selected)}`}>
          <h4 style={{ textTransform: "capitalize" }}>
            {(() => {
              const [y, m, d] = selected.split("-").map(Number);
              return new Date(y, m - 1, d).toLocaleDateString("es-ES", {
                weekday: "long",
                day: "numeric",
                month: "long",
              });
            })()}
          </h4>
          {selectedSessions.length === 0 ? (
            <p className="muted">
              Sin sesiones registradas este día.
              {selected === today && " Cuando leas, usá el cronómetro de arriba: queda guardado acá."}
            </p>
          ) : (
            <>
              <p className="muted" style={{ marginTop: 0 }}>
                Total: <b style={{ color: "var(--ink)" }}>{formatDuration(selectedSeconds)}</b> en{" "}
                {selectedSessions.length} sesión{selectedSessions.length === 1 ? "" : "es"}.
              </p>
              {selectedSessions.map((s) => {
                const book = s.bookId ? bookById.get(s.bookId) : undefined;
                return (
                  <div key={s.id} className="exl-session-row">
                    <div>
                      <b>{book ? book.title : "Lectura libre"}</b>
                      <span>
                        {book
                          ? s.unitValue != null
                            ? `Hasta ${unitLabel(book.unit, s.unitValue)} ${s.unitValue}`
                            : `Vas en ${unitLabel(book.unit, book.current)} ${book.current}`
                          : "Sin libro asignado"}
                      </span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <b>{formatDuration(s.seconds)}</b>
                      {book && (
                        <button
                          type="button"
                          className="exl-open"
                          style={{ fontSize: 12.5 }}
                          onClick={() => onOpenBook(book.id)}
                        >
                          Ver ficha →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </aside>
      </section>
    </>
  );
}
