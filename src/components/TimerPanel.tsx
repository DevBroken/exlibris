import { useEffect, useState } from "react";
import type { Book, TimerState } from "@/lib/types";
import { formatClock } from "@/lib/store";

interface TimerPanelProps {
  books: Book[];
  timer: TimerState;
  onTimerChange: (timer: TimerState) => void;
  /**
   * Registra la sesión: suma el tiempo y, si hay libro y unidad marcada, avanza el progreso.
   * startedAt/endedAt = inicio/fin reales (ISO) para el registro de sesiones (Punto 6).
   */
  onRegister: (
    bookId: string | null,
    seconds: number,
    unitValue: number | null,
    startedAt?: string | null,
    endedAt?: string | null,
  ) => void;
}

export default function TimerPanel({ books, timer, onTimerChange, onRegister }: TimerPanelProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!timer.running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [timer.running]);

  const elapsed =
    timer.elapsed +
    (timer.running && timer.startedAt ? Math.max(0, (now - timer.startedAt) / 1000) : 0);
  const selectedBook = books.find((b) => b.id === timer.bookId) ?? null;

  const start = () =>
    onTimerChange({
      ...timer,
      running: true,
      startedAt: Date.now(),
      // El inicio de la sesión es el primer ▶ desde 0; al reanudar tras pausa se conserva.
      sessionStartedAt: timer.sessionStartedAt ?? Date.now(),
    });

  const pause = () =>
    onTimerChange({
      ...timer,
      elapsed: Math.floor(elapsed),
      running: false,
      startedAt: null,
    });

  const reset = () =>
    onTimerChange({ ...timer, elapsed: 0, running: false, startedAt: null, sessionStartedAt: null, markedUnit: "" });

  const register = () => {
    const seconds = Math.floor(elapsed);
    if (seconds < 1) return;
    const parsed = parseInt(timer.markedUnit, 10);
    const unitValue =
      selectedBook && Number.isFinite(parsed) ? Math.max(0, parsed) : null;
    const ended = new Date();
    const started =
      timer.sessionStartedAt != null
        ? new Date(timer.sessionStartedAt)
        : new Date(ended.getTime() - seconds * 1000);
    onRegister(timer.bookId, seconds, unitValue, started.toISOString(), ended.toISOString());
    onTimerChange({ ...timer, elapsed: 0, running: false, startedAt: null, sessionStartedAt: null, markedUnit: "" });
  };

  return (
    <section className="exl-timer" aria-label="Sesión de lectura">
      <div className="exl-timer-info">
        <div className="exl-timer-icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2.5M9 2.5h6" />
          </svg>
        </div>
        <div>
          <h2>Sesión de Lectura</h2>
          <p>Cronometra tu tiempo y regístralo en tu libro actual.</p>
        </div>
      </div>

      <div className="exl-timer-book">
        <label className="sr-only" htmlFor="timer-book">
          Libro de la sesión
        </label>
        <select
          id="timer-book"
          className="exl-select"
          value={timer.bookId ?? ""}
          onChange={(e) =>
            onTimerChange({
              ...timer,
              bookId: e.target.value || null,
              markedUnit: "",
            })
          }
        >
          <option value="">Lectura libre (sin libro)</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} — {b.author}
            </option>
          ))}
        </select>

        {selectedBook && (
          <>
            <label className="exl-page-mark">
              <span>
                {selectedBook.unit === "paginas" ? "Página" : "Capítulo"} actual
              </span>
              <input
                className="exl-input"
                type="number"
                min={0}
                max={selectedBook.total}
                inputMode="numeric"
                placeholder={String(selectedBook.current)}
                value={timer.markedUnit}
                onChange={(e) =>
                  onTimerChange({ ...timer, markedUnit: e.target.value })
                }
                aria-label={`Marcar ${selectedBook.unit === "paginas" ? "página" : "capítulo"} actual al registrar`}
              />
            </label>
            <span className="exl-page-hint">
              Al registrar, el progreso se actualiza a este valor.
            </span>
          </>
        )}
      </div>

      <div className={`exl-clock${timer.running ? " running" : ""}`} aria-live="off">
        {formatClock(elapsed)}
      </div>

      <div className="exl-timer-actions">
        <div className="exl-timer-actions-row">
          {timer.running ? (
            <button type="button" className="exl-btn exl-btn-dark exl-btn-sm" onClick={pause}>
              ❚❚ Pausar
            </button>
          ) : (
            <button type="button" className="exl-btn exl-btn-dark exl-btn-sm" onClick={start}>
              ▶ Iniciar
            </button>
          )}
          <button type="button" className="exl-btn exl-btn-ghost exl-btn-sm" onClick={reset}>
            ↺ Reiniciar
          </button>
        </div>
        <button
          type="button"
          className="exl-btn exl-btn-primary exl-btn-sm"
          onClick={register}
          disabled={Math.floor(elapsed) < 1}
          title="Guarda la sesión en el calendario y en el libro elegido"
        >
          ⚑ Registrar sesión
        </button>
      </div>
    </section>
  );
}
