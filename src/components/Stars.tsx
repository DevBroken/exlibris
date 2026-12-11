interface StarsProps {
  value: number;
  onChange?: (value: number) => void;
  size?: number;
}

/** Estrellas de valoración: solo lectura si no hay onChange. */
export default function Stars({ value, onChange, size = 15 }: StarsProps) {
  if (!onChange) {
    return (
      <span className="exl-stars" style={{ fontSize: size }} aria-label={`${value} de 5 estrellas`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= value ? "" : "off"}>★</span>
        ))}
      </span>
    );
  }
  return (
    <span role="radiogroup" aria-label="Tu calificación">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`star-input${n <= value ? " on" : ""}`}
          style={{ fontSize: size + 11 }}
          onClick={() => onChange(n === value ? 0 : n)}
          aria-label={`${n} estrella${n > 1 ? "s" : ""}`}
          aria-checked={n === value}
          role="radio"
        >
          ★
        </button>
      ))}
    </span>
  );
}
