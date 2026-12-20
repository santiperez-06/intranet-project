import type { Project } from "@intranet/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api";

type Change = { path: string; method: string; body?: unknown; form?: HTMLFormElement };

export function ProjectsPage() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["projects"], queryFn: () => api<Project[]>("/projects") });
  const save = useMutation({
    mutationFn: (c: Change) => api<unknown>(c.path, c.method, c.body),
    onSuccess: (_data, c) => {
      if (c.method === "POST") c.form?.reset();
      return client.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>, path: string, method: string) {
    event.preventDefault();
    const form = event.currentTarget;
    save.mutate({ path, method, form, body: Object.fromEntries(new FormData(form)) });
  }

  const fields = (d?: Project) => (
    <>
      <input name="name" aria-label="Nombre" placeholder="Nombre" defaultValue={d?.name} required />
      <input name="description" aria-label="Descripción" placeholder="Descripción" defaultValue={d?.description} />
    </>
  );

  return (
    <>
      <Link to="/">Volver</Link>
      <h2>Proyectos</h2>
      {(query.error ?? save.error) && <p role="alert">{(query.error ?? save.error)?.message}</p>}
      <form onSubmit={(e) => submit(e, "/projects", "POST")}>
        {fields()} <button disabled={save.isPending}>Crear proyecto</button>
      </form>
      <hr />
      {query.data?.map((d) => (
        <form key={d.id} onSubmit={(e) => submit(e, `/projects/${d.id}`, "PUT")}>
          {fields(d)} <button disabled={save.isPending}>Guardar</button>{" "}
          <button type="button" onClick={() => {
            if (confirm(`¿Eliminar ${d.name}?`)) save.mutate({ path: `/projects/${d.id}`, method: "DELETE" });
          }}>Eliminar</button>
        </form>
      ))}
    </>
  );
}
