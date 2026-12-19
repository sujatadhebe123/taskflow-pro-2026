import { CalendarDays, Pencil, Trash2 } from 'lucide-react';
import { isPast, parseISO, format } from 'date-fns';

const priorityStyle = { low: 'bg-slate-100 text-slate-600', medium: 'bg-amber-50 text-amber-700', high: 'bg-rose-50 text-rose-700' };
export default function TaskCard({ task, onEdit, onDelete, compact = false }) {
  const overdue = task.dueDate && task.status !== 'completed' && isPast(parseISO(task.dueDate.slice(0, 10))) && task.dueDate.slice(0, 10) !== new Date().toISOString().slice(0, 10);
  return <article draggable onDragStart={(e) => e.dataTransfer.setData('text/task-id', task._id)} className="group rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
    <div className="flex items-start justify-between gap-2"><h3 className={`font-semibold leading-snug text-slate-800 ${compact ? 'text-sm' : ''}`}>{task.title}</h3><div className="flex shrink-0 gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"><button onClick={() => onEdit(task)} aria-label="Edit task" className="rounded-lg p-1.5 text-slate-400 hover:bg-violet-50 hover:text-violet-700"><Pencil size={14}/></button><button onClick={() => onDelete(task)} aria-label="Delete task" className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14}/></button></div></div>
    {task.description && !compact && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">{task.description}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${priorityStyle[task.priority]}`}>{task.priority}</span>{task.project?.name && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-semibold text-violet-700">{task.project.name}</span>}</div>
    {task.dueDate && <div className={`mt-3 flex items-center gap-1.5 text-xs ${overdue ? 'font-semibold text-rose-600' : 'text-slate-400'}`}><CalendarDays size={13}/>{overdue ? 'Overdue · ' : ''}{format(parseISO(task.dueDate), 'MMM d, yyyy')}</div>}
  </article>;
}
