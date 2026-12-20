import type { Employee, Project, Role } from "@intranet/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api";

export function UsersPage() {
  const client = useQueryClient();
  const users = useQuery({ queryKey: ["users"], queryFn: () => api<Employee[]>("/users") });
  const projects = useQuery({ queryKey: ["projects"], queryFn: () => api<Project[]>("/projects") });
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api<Role[]>("/roles") });
  const save = useMutation({
    mutationFn: (c: { id?: string; body: unknown; form: HTMLFormElement }) =>
      api(c.id ? `/users/${c.id}` : "/users", c.id ? "PUT" : "POST", c.body),
    onSuccess: (_data, c) => {
      if (!c.id) c.form.reset();
      return client.invalidateQueries({ queryKey: ["users"] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>, id?: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = {
      ...Object.fromEntries(data),
      memberships: data.getAll("projectIds").map((pid) => ({
        projectId: pid,
        accessRoleId: data.get(`role-${pid}`) || null,
      })),
      active: data.has("active"),
    };
    save.mutate({ id, body, form });
  }

  const fields = (u?: Employee) => (
    <>
      <input name="name" aria-label="Nombre" placeholder="Nombre" defaultValue={u?.name} required />
      <input name="email" type="email" aria-label="Email" placeholder="Email" defaultValue={u?.email} required />
      <select name="role" aria-label="Tipo de cuenta" defaultValue={u?.role ?? "user"}>
        <option value="user">Empleado</option>
        <option value="admin">Admin</option>
      </select>
      <fieldset>
        <legend>Proyectos y rol en cada uno</legend>
        {projects.data?.map((p) => {
          const member = u?.memberships.find((m) => m.projectId === p.id);
          return (
            <div key={p.id}>
              <label><input type="checkbox" name="projectIds" value={p.id} defaultChecked={!!member} /> {p.name}</label>{" "}
              <select name={`role-${p.id}`} aria-label={`Rol en ${p.name}`} defaultValue={member?.accessRoleId ?? ""}>
                <option value="">Sin rol</option>
                {roles.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
          );
        })}
      </fieldset>
    </>
  );

  const error = users.error ?? roles.error ?? projects.error ?? save.error;
  // Las casillas necesitan los proyectos antes de fijar su valor inicial
  if (!users.data || !projects.data || !roles.data) return <p>{error?.message ?? "Cargando…"}</p>;

  return (
    <>
      <Link to="/">Volver</Link>
      <h2>Empleados</h2>
      {error && <p role="alert">{error.message}</p>}
      <form onSubmit={(e) => submit(e)}>
        {fields()}
        <input name="password" type="password" aria-label="Contraseña" placeholder="Contraseña inicial" autoComplete="new-password" minLength={8} required />
        <button disabled={save.isPending}>Crear empleado</button>
      </form>
      <hr />
      {users.data.map((u) => (
        <form key={u.id} onSubmit={(e) => submit(e, u.id)}>
          {fields(u)}
          <label><input type="checkbox" name="active" defaultChecked={u.active} /> Activo</label>{" "}
          <button disabled={save.isPending}>Guardar</button>
        </form>
      ))}
    </>
  );
}
