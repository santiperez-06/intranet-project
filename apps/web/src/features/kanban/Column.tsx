import type { Task, TaskStatus } from "@intranet/shared";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Actions = { onEdit?: (task: Task) => void; onDelete?: (task: Task) => void };

function Card({ task, onEdit, onDelete }: { task: Task } & Actions) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({ id: task.id, disabled: { draggable: !task.canMove } });
  return (
    <article ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, border: "1px solid gray", borderRadius: 6, padding: "0.5rem", marginBottom: "0.5rem" }}>
      {task.canMove && <button ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Mover ${task.title}`} style={{ cursor: "grab", touchAction: "none" }}>⠿</button>}{" "}
      <strong>{task.title}</strong>
      {task.description && <p>{task.description}</p>}
      <p><small>{task.projectName}: {task.assigneeName}{task.dueDate && `, vence ${task.dueDate.split("-").reverse().join("/")}`}</small></p>
      {onEdit && (task.canEdit || task.canAssign) && <button onClick={() => onEdit(task)}>Editar</button>}{" "}
      {onDelete && task.canDelete && <button onClick={() => onDelete(task)}>Eliminar</button>}
    </article>
  );
}

export function Column({ status, title, tasks, ...actions }: { status: TaskStatus; title: string; tasks: Task[] } & Actions) {
  const { setNodeRef } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} style={{ minHeight: 200 }}>
      <h3>{title}</h3>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        {tasks.map((t) => <Card key={t.id} task={t} {...actions} />)}
      </SortableContext>
    </section>
  );
}
