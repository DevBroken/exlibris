interface CollectionIconProps {
  size?: number;
}

/** Ícono de línea para colecciones (libros en un estante). Sin emoji. */
export default function CollectionIcon({ size = 16 }: CollectionIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: "none" }}
    >
      <path d="M5 3h4v18H5z" />
      <path d="M11 3h4v18h-4z" />
      <path d="M17.5 4.2l3.4.9-4.4 14.7-3.4-.9z" />
      <path d="M3 21h18" />
    </svg>
  );
}
