import { Navigate, Outlet } from "react-router";
import { authClient } from "../../lib/auth-client";

export function ProtectedRoute() {
  const { data: session, isPending } = authClient.useSession();
  if (isPending) return <p>Cargando…</p>;
  if (!session) return <Navigate to="/login" replace />;
  return <Outlet />;
}
