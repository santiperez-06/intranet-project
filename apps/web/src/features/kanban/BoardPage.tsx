import { taskStatuses, type Task, type TaskOptions, type TaskStatus } from "@intranet/shared";
import { closestCorners, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api";
import { authClient } from "../../lib/auth-client";
import { Column } from "./Column";

const titles: Record<TaskStatus, string> = { TODO: "Pendiente", IN_PROGRESS: "En curso", DONE: "Hecho" };
type Change = { path: string; method: string; body?: unknown };

export function BoardPage() {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id ?? "";
  const client = useQueryClient();
  const key = ["tasks", userId];
  const tasks = useQuery({ queryKey: key, queryFn: () => api<Task[]>("/tasks") });
  const options = useQuery({ queryKey: ["options", userId], queryFn: () => api<TaskOptions>("/tasks/options") });
  const [editing, setEditing] = useState<Task | null>(null);
  const [projectId, setProjectId] = useState("");
  function edit(task: Task | null) {
    setEditing(task);
    setProjectId(task?.projectId ?? "");
  }
  const projects = options.data?.projects ?? [];
  const creatable = projects.filter((p) => p.permissions.canCreate);
  const choices = editing ? projects.filter((p) => p.permissions.canEdit || p.id === editing.projectId) : creatable;
  const canAssign = projects.find((p) => p.id === projectId)?.permissions.canAssign;
  const locked = !!editing && !editing.canEdit;
  const save = useMutation({
    mutationFn: (c: Change) => api(c.path, c.method, c.body),
    onSettled: () => client.invalidateQueries({ queryKey: ["tasks"] }),
  });
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    const all = tasks.data ?? [];
    const moved = all.find((t) => t.id === active.id);
    if (!moved || !over || over.id === active.id) return;
    const target = all.find((t) => t.id === over.id);
    const status = target?.status ?? (over.id as TaskStatus);
    const column = all.filter((t) => t.status === status);
    let beforeId: string | null = null;
    if (target) {
      const to = column.indexOf(target);
      const from = column.indexOf(moved);
      // Al bajar dentro de la misma columna, la tarjeta queda después del destino
      beforeId = from >= 0 && from < to ? (column[to + 1]?.id ?? null) : target.id;
    }
    // Actualización optimista: se ve el cambio antes de que responda la API
    const next = all.filter((t) => t.id !== moved.id);
    const index = beforeId ? next.findIndex((t) => t.id === beforeId) : next.length;
    next.splice(index, 0, { ...moved, status });
    client.setQueryData(key, next);
    save.mutate({ path: `/tasks/${moved.id}/move`, method: "PATCH", body: { status, beforeId } });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    // Los campos deshabilitados no se envían: conservan el valor de base
    const base = editing
      ? { title: editing.title, description: editing.description, projectId: editing.projectId, assigneeId: editing.assigneeId, dueDate: editing.dueDate }
      : { assigneeId: userId };
    const merged: Record<string, unknown> = { ...base, ...Object.fromEntries(data) };
    const body = { ...merged, dueDate: merged.dueDate || null };
    save.mutate(
      { path: editing ? `/tasks/${editing.id}` : "/tasks", method: editing ? "PUT" : "POST", body },
      { onSuccess: () => { form.reset(); edit(null); } },
    );
  }

  const error = tasks.error ?? options.error ?? save.error;
  return (
    <>
      <Link to="/">Volver</Link>
      <h2>Tareas</h2>
      {error && <p role="alert">{error.message}</p>}
      {(editing || creatable.length > 0) && (
        <form key={editing?.id ?? "new"} onSubmit={submit}>
          <input name="title" aria-label="Título" placeholder="Título" defaultValue={editing?.title} disabled={locked} required />
          <input name="description" aria-label="Descripción" placeholder="Descripción" defaultValue={editing?.description} disabled={locked} />
          <select name="projectId" aria-label="Proyecto" value={projectId} onChange={(e) => setProjectId(e.target.value)} disabled={locked} required>
            <option value="">Proyecto…</option>
            {choices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {canAssign ? (
            <select name="assigneeId" aria-label="Asignada a" defaultValue={editing?.assigneeId ?? ""} required>
              <option value="">Asignar a…</option>
              {editing && <option value={editing.assigneeId}>{editing.assigneeName} (actual)</option>}
              {projects.find((p) => p.id === projectId)?.members
                .filter((m) => m.id !== editing?.assigneeId)
                .map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          ) : !editing && <small>Se asignará a ti</small>}
          <input name="dueDate" type="date" aria-label="Fecha límite" defaultValue={editing?.dueDate ?? ""} disabled={locked} />
          <button disabled={save.isPending}>{editing ? "Guardar cambios" : "Crear tarea"}</button>
          {editing && <button type="button" onClick={() => edit(null)}>Cancelar</button>}
        </form>
      )}
      {tasks.isPending ? <p>Cargando…</p> : (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={onDragEnd}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1rem" }}>
            {taskStatuses.map((status) => (
              <Column key={status} status={status} title={titles[status]}
                tasks={(tasks.data ?? []).filter((t) => t.status === status)}
                onEdit={edit}
                onDelete={(t) => {
                  if (confirm(`¿Eliminar ${t.title}?`)) save.mutate({ path: `/tasks/${t.id}`, method: "DELETE" });
                }} />
            ))}
          </div>
        </DndContext>
      )}
    </>
  );
}
