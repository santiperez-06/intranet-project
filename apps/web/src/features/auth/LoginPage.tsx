import { loginSchema } from "@intranet/shared";
import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { authClient } from "../../lib/auth-client";

export function LoginPage() {
  const { data: session } = authClient.useSession();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  if (session) return <Navigate to="/" replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = loginSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisa los datos");
      return;
    }
    setError("");
    setSending(true);
    const result = await authClient.signIn.email(parsed.data);
    setSending(false);
    if (result.error) setError("No se pudo entrar. Revisa el email y la contraseña.");
  }

  return (
    <form onSubmit={onSubmit} noValidate style={{ display: "grid", gap: "1rem", maxWidth: 320 }}>
      <label>Email <input name="email" type="email" autoComplete="username" /></label>
      <label>Contraseña <input name="password" type="password" autoComplete="current-password" /></label>
      {error && <p role="alert">{error}</p>}
      <button disabled={sending}>Entrar</button>
    </form>
  );
}
