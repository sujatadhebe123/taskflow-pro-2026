import { createElement } from 'react';
import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, ListTodo } from 'lucide-react';
import api from '../api/client';
import toast from 'react-hot-toast';

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981'];
export default function Analytics() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/analytics/summary').then((r) => setData(r.data)).catch((e) => toast.error(e.response?.data?.message || 'Could not load analytics.')); }, []);
  if (!data) return <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500">Loading analytics…</div>;
  const statusData = [{name:'To do',value:data.byStatus.todo},{name:'In progress',value:data.byStatus['in-progress']},{name:'Completed',value:data.byStatus.completed}];
  const priorityData = [{name:'Low',value:data.byPriority.low},{name:'Medium',value:data.byPriority.medium},{name:'High',value:data.byPriority.high}];
  const cards = [{label:'All tasks',value:data.counts.total,icon:ListTodo},{label:'Completed',value:data.counts.completed,icon:CheckCircle2},{label:'Active work',value:data.counts.inProgress+data.counts.todo,icon:Activity},{label:'Overdue',value:data.counts.overdue,icon:AlertTriangle}];
  return (
    <>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Your progress, visualized</h2>
        <p className="mt-1 text-sm text-slate-500">A snapshot of how work is moving through your workspace.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{label}</p>
              {createElement(Icon, { size: 18, className: 'text-violet-600' })}
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">Tasks by status</h3>
          <p className="mt-1 text-xs text-slate-400">Current workflow distribution</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false}/>
                <XAxis dataKey="name" tick={{ fontSize: 12 }}/>
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }}/>
                <Tooltip/>
                <Bar dataKey="value" name="Tasks" radius={[8, 8, 0, 0]}>
                  {statusData.map((entry, index) => <Cell key={entry.name} fill={COLORS[index]}/>)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">Priority distribution</h3>
          <p className="mt-1 text-xs text-slate-400">How tasks are prioritized</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={priorityData} dataKey="value" nameKey="name" cx="50%" cy="46%" outerRadius={92} innerRadius={55} paddingAngle={4}>
                  {priorityData.map((entry, index) => <Cell key={entry.name} fill={COLORS[index]}/>)}
                </Pie>
                <Tooltip/>
                <Legend/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <section className="mt-5 rounded-2xl bg-gradient-to-r from-violet-700 to-indigo-600 p-6 text-white">
        <p className="text-xs font-bold uppercase tracking-widest text-violet-200">Completion rate</p>
        <div className="mt-2 flex items-end gap-3">
          <p className="text-4xl font-bold">{data.completionRate}%</p>
          <p className="pb-1 text-sm text-violet-100">of all tasks are complete</p>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-white" style={{ width: `${data.completionRate}%` }}/>
        </div>
      </section>
    </>
  );
}
