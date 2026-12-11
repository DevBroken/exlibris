import { signOutCurrent } from "@/lib/auth";

/** Email de la sesión + Salir (Punto 7), para el header de las páginas con login. */
export default function AuthWidget({ email }: { email: string }) {
  return (
    <span className="exl-auth-widget">
      <span className="exl-auth-email" title={email}>{email}</span>
      <button
        type="button"
        className="exl-btn exl-btn-ghost exl-btn-sm"
        onClick={async () => {
          await signOutCurrent();
          window.location.href = "/login/";
        }}
      >
        Salir
      </button>
    </span>
  );
}
