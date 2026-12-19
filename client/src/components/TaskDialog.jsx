import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const blank = { title: '', description: '', status: 'todo', priority: 'medium', dueDate: '', project: '' };
export default function TaskDialog({ open, task, projects, onClose, onSave }) {
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) setForm(task ? { title: task.title || '', description: task.description || '', status: task.status || 'todo', priority: task.priority || 'medium', dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '', project: task.project?._id || task.project || '' } : blank);
  }, [open, task]);
  if (!open) return null;
  const change = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try { await onSave({ ...form, dueDate: form.dueDate || null, project: form.project || null }); onClose(); }
    finally { setSaving(false); }
  };
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <form onSubmit={submit} className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl">
      <div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-violet-600">{task ? 'Update task' : 'New item'}</p><h2 className="mt-1 text-xl font-bold text-slate-900">{task ? 'Edit task' : 'Create a task'}</h2></div><button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"><X size={19}/></button></div>
      <div className="space-y-4">
        <label className="block text-sm font-semibold text-slate-700">Task title<input autoFocus name="title" value={form.title} onChange={change} maxLength="120" required placeholder="What needs to get done?" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"/></label>
        <label className="block text-sm font-semibold text-slate-700">Description<textarea name="description" value={form.description} onChange={change} rows="3" maxLength="2000" placeholder="Add useful details…" className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"/></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">Status<select name="status" value={form.status} onChange={change} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal"><option value="todo">To do</option><option value="in-progress">In progress</option><option value="completed">Completed</option></select></label>
          <label className="text-sm font-semibold text-slate-700">Priority<select name="priority" value={form.priority} onChange={change} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <label className="text-sm font-semibold text-slate-700">Due date<input type="date" name="dueDate" value={form.dueDate} onChange={change} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal"/></label>
          <label className="text-sm font-semibold text-slate-700">Project<select name="project" value={form.project} onChange={change} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal"><option value="">No project</option>{projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></label>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={saving} className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-200 hover:bg-violet-700 disabled:opacity-60">{saving ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button></div>
    </form>
  </div>;
}
