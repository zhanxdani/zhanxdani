import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CvPage } from './cv/CvPage';
import { Home } from './Home';
import { consoleGreeting } from './easter/eggs';
import { AdminHost } from './admin/AdminHost';

/** Addresses from before the table was the front door: these parameters belong to the 3D scene. */
const wants3D = () => /[?&](force3d|hq|proto|gfx|time)\b/.test(window.location.search);

export default function App() {
  useEffect(() => { consoleGreeting(); }, []);
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/cv" element={<CvPage />} />
        {/* one element for the table and the diner, so moving between them keeps both alive */}
        <Route element={<Home />}>
          <Route path="/" element={wants3D() ? <Navigate to={`/3d${window.location.search}${window.location.hash}`} replace /> : null} />
          <Route path="/3d" element={null} />
          <Route path="/table" element={<Navigate to={`/${window.location.hash}`} replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AdminHost />
    </BrowserRouter>
  );
}
