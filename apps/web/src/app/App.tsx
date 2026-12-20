import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, Outlet, Route, Routes } from "react-router";
import { UsersPage } from "../features/admin/UsersPage";
import { ProjectsPage } from "../features/projects/ProjectsPage";
import { LoginPage } from "../features/auth/LoginPage";
import { ProtectedRoute } from "../features/auth/ProtectedRoute";
import { BoardPage } from "../features/kanban/BoardPage";
import { RolesPage } from "../features/roles/RolesPage";
import { authClient } from "../lib/auth-client";

function Home() {
  const { data: session } = authClient.useSession();
  const queryClient = useQueryClient();

  async function signOut() {
    await authClient.signOut();
    queryClient.clear();
  }

  return (
    <>
      <p>Hola, {session?.user.name}. Tu rol es {session?.user.role}.</p>
      <p><Link to="/tareas">Tablero de tareas</Link></p>
      {session?.user.role === "admin" && (
        <p><Link to="/proyectos">Proyectos</Link> | <Link to="/empleados">Empleados</Link> | <Link to="/roles">Roles</Link></p>
      )}
      <button onClick={signOut}>Cerrar sesión</button>
    </>
  );
}

// Solo oculta pantallas; el permiso real lo comprueba la API
function AdminRoute() {
  const { data: session } = authClient.useSession();
  if (session?.user.role !== "admin") return <Navigate to="/" replace />;
  return <Outlet />;
}

export function App() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", margin: "3rem auto", maxWidth: 960, padding: "0 1rem" }}>
      <h1>Intranet</h1>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Home />} />
          <Route path="/tareas" element={<BoardPage />} />
          <Route element={<AdminRoute />}>
            <Route path="/proyectos" element={<ProjectsPage />} />
            <Route path="/roles" element={<RolesPage />} />
            <Route path="/empleados" element={<UsersPage />} />
          </Route>
        </Route>
        <Route path="*" element={<p>Esta página no existe.</p>} />
      </Routes>
    </main>
  );
}
