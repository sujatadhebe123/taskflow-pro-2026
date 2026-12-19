import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';

const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Analytics = lazy(() => import('./pages/Analytics.jsx'));
const Projects = lazy(() => import('./pages/Projects.jsx'));
const Team = lazy(() => import('./pages/Team.jsx'));
const Gantt = lazy(() => import('./pages/Gantt.jsx'));
const Assistant = lazy(() => import('./pages/Assistant.jsx'));

function PageLoader() {
  return <div role="status" className="grid min-h-40 place-items-center text-sm text-slate-500">Loading page…</div>;
}

function SuspendedPage({ children }) {
  return <Suspense fallback={<PageLoader/>}>{children}</Suspense>;
}

export default function App() {
  return <>
    <Toaster position="top-right" toastOptions={{ duration: 3200, style: { borderRadius: '14px', fontSize: '13px' } }}/>
    <Routes>
      <Route path="/login" element={<SuspendedPage><AuthPage/></SuspendedPage>}/>
      <Route path="/register" element={<SuspendedPage><AuthPage/></SuspendedPage>}/>
      <Route path="/" element={<ProtectedRoute><AppLayout/></ProtectedRoute>}>
        <Route index element={<SuspendedPage><Dashboard/></SuspendedPage>}/>
        <Route path="board" element={<SuspendedPage><Dashboard view="board"/></SuspendedPage>}/>
        <Route path="calendar" element={<SuspendedPage><Dashboard view="calendar"/></SuspendedPage>}/>
        <Route path="analytics" element={<SuspendedPage><Analytics/></SuspendedPage>}/>
        <Route path="projects" element={<SuspendedPage><Projects/></SuspendedPage>}/>
        <Route path="team" element={<SuspendedPage><Team/></SuspendedPage>}/>
        <Route path="timeline" element={<SuspendedPage><Gantt/></SuspendedPage>}/>
        <Route path="assistant" element={<SuspendedPage><Assistant/></SuspendedPage>}/>
      </Route>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </>;
}
