import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, KanbanSquare, CalendarDays, ChartNoAxesCombined, FolderKanban, LogOut, CheckCircle2, Menu, X, Users, GanttChart, Sparkles } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { createElement, useState } from 'react';

const links = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/board', label: 'Kanban board', icon: KanbanSquare },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/team', label: 'Team', icon: Users },
  { to: '/timeline', label: 'Timeline', icon: GanttChart },
  { to: '/assistant', label: 'AI assistant', icon: Sparkles }
];
export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const title = links.find((link) => link.to === location.pathname)?.label || 'Workspace';
  const sidebar = <><div className="flex items-center gap-3 px-6 py-7"><div className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-600 text-white shadow-lg shadow-violet-900/30"><CheckCircle2 size={23}/></div><div><p className="text-lg font-extrabold tracking-tight text-white">taskflow<span className="text-violet-300">.</span></p><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-slate-400">Personal workspace</p></div></div><div className="mx-5 mb-5 rounded-2xl border border-white/10 bg-white/5 p-3"><p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Your space</p><p className="mt-1 truncate text-sm font-semibold text-white">{user?.name || 'My workspace'}</p><p className="mt-0.5 truncate text-xs text-slate-400">{user?.email}</p></div><nav className="space-y-1 px-3">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition ${isActive ? 'bg-violet-600 text-white shadow-lg shadow-violet-950/30' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>{createElement(Icon, { size: 18 })}{label}</NavLink>)}</nav><div className="mt-auto p-4"><div className="mb-4 rounded-2xl bg-gradient-to-br from-violet-600/30 to-indigo-500/10 p-4"><p className="text-xs font-semibold text-violet-200">Small steps, big progress.</p><p className="mt-1 text-[11px] leading-relaxed text-slate-400">Keep your focus on what matters today.</p></div><button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-slate-400 hover:bg-white/5 hover:text-white"><LogOut size={18}/>Sign out</button></div></>;
  return <div className="min-h-screen bg-[#f7f7fb] md:flex"><aside className="hidden w-64 shrink-0 flex-col bg-[#17152b] md:flex">{sidebar}</aside>{mobileOpen && <div className="fixed inset-0 z-40 bg-slate-950/40 md:hidden" onClick={() => setMobileOpen(false)}><aside className="flex h-full w-72 flex-col bg-[#17152b]" onClick={(e) => e.stopPropagation()}>{sidebar}</aside></div>}<main className="min-w-0 flex-1"><header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200/70 bg-white/85 px-5 backdrop-blur-xl sm:px-8"><div className="flex items-center gap-3"><button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={20}/> : <Menu size={20}/>}</button><div><p className="text-xs font-medium text-slate-400">Workspace / {title}</p><h1 className="text-lg font-bold text-slate-900">{title}</h1></div></div><div className="flex items-center gap-3"><span className="hidden text-sm font-medium text-slate-600 sm:block">Welcome, {user?.name?.split(' ')[0]}</span><div className="grid h-9 w-9 place-items-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">{user?.name?.charAt(0)?.toUpperCase()}</div></div></header><div className="mx-auto max-w-[1500px] p-5 sm:p-8"><Outlet/></div></main></div>;
}
