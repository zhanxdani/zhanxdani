import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CvPage } from './cv/CvPage';
import { canRun3D } from './lib/capability';
import { consoleGreeting } from './easter/eggs';
import { AdminHost } from './admin/AdminHost';

const Pizzeria3D = lazy(() => import('./Pizzeria3D'));
const Table = lazy(() => import('./table/Table'));

export default function App() {
  useEffect(() => { consoleGreeting(); }, []);
  const ok = canRun3D();
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/cv" element={<CvPage />} />
        <Route path="/table" element={<Suspense fallback={<div className="boot">Laying the table…</div>}><Table /></Suspense>} />
        <Route path="/" element={ok ? <Suspense fallback={<div className="boot">Warming up…</div>}><Pizzeria3D /></Suspense> : <Navigate to="/cv" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AdminHost />
    </BrowserRouter>
  );
}
