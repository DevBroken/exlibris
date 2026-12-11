import { useEffect, useState } from "react";

interface BookCoverProps {
  title: string;
  coverUrl: string;
  /** "lg" = tamaño de la ficha; por defecto, tamaño de tarjeta. */
  size?: "sm" | "lg";
}

/**
 * Portada por URL (Punto 3). Sin URL —o si la imagen no carga— muestra
 * un placeholder con la inicial del título, así la tarjeta nunca queda rota.
 */
export default function BookCover({ title, coverUrl, size = "sm" }: BookCoverProps) {
  const [broken, setBroken] = useState(false);
  const url = coverUrl.trim();

  useEffect(() => {
    setBroken(false);
  }, [url]);

  const initial = title.trim().charAt(0).toUpperCase() || "?";
  const className = `exl-book-cover${size === "lg" ? " exl-book-cover-lg" : ""}`;

  if (!url || broken) {
    return (
      <div className={`${className} exl-book-cover-placeholder`} aria-hidden="true">
        {initial}
      </div>
    );
  }

  return (
    <img
      className={`${className} exl-book-cover-img`}
      src={url}
      alt={`Portada de ${title}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
    />
  );
}
