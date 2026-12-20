import type { Role } from "@intranet/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api";

const permissions = [
  ["canCreate", "Crear tareas"],
  ["canEdit", "Modificar tareas"],
  ["canDelete", "Eliminar tareas"],
  ["canAssign", "Asignar a otros"],
] as const;
type Change = { path: string; method: string; body?: unknown; form?: HTMLFormElement };

export function RolesPage() {
  const client = useQueryClient();
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api<Role[]>("/roles") });
  const save = useMutation({
    mutationFn: (c: Change) => api<unknown>(c.path, c.method, c.body),
    onSuccess: (_data, c) => {
      if (c.method === "POST") c.form?.reset();
      return client.invalidateQueries({ queryKey: ["roles"] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>, path: string, method: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = { name: data.get("name"), ...Object.fromEntries(permissions.map(([key]) => [key, data.has(key)])) };
    save.mutate({ path, method, body, form });
  }

  const fields = (r?: Role) => (
    <>
      <input name="name" aria-label="Nombre del rol" placeholder="Nombre del rol" defaultValue={r?.name} required />
      {permissions.map(([key, label]) => (
        <label key={key}><input type="checkbox" name={key} defaultChecked={r?.[key]} /> {label}</label>
      ))}
    </>
  );
  const error = roles.error ?? save.error;

  return (
    <>
      <Link to="/">Volver</Link>
      <h2>Roles</h2>
      {error && <p role="alert">{error.message}</p>}
      <form onSubmit={(e) => submit(e, "/roles", "POST")}>
        {fields()} <button disabled={save.isPending}>Crear rol</button>
      </form>
      <hr />
      {roles.data?.map((r) => (
        <form key={r.id} onSubmit={(e) => submit(e, `/roles/${r.id}`, "PUT")}>
          {fields(r)} <button disabled={save.isPending}>Guardar</button>
          <button type="button" onClick={() => {
            if (confirm(`¿Eliminar el rol ${r.name}?`)) save.mutate({ path: `/roles/${r.id}`, method: "DELETE" });
          }}>Eliminar</button>
        </form>
      ))}
    </>
  );
}
