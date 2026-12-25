import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CvPage } from './cv/CvPage';
import { Home } from './Home';
import { consoleGreeting } from './easter/eggs';
import { AdminHost } from './admin/AdminHost';
import { tidyAddress } from './lang';

// the language has been read from the address
tidyAddress();
// Addresses from before the table was the front door: these parameters belong to the 3D scene.
// Only on the way in: from then on `/` is the way back to the table, whatever the address carries.
if (window.location.pathname === '/' && /[?&](force3d|hq|proto|gfx|time)\b/.test(window.location.search)) {
  window.history.replaceState(null, '', `/3d${window.location.search}${window.location.hash}`);
}

export default function App() {
  useEffect(() => { consoleGreeting(); }, []);
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/cv" element={<CvPage />} />
        {/* one element for the table and the diner, so moving between them keeps both alive */}
        <Route element={<Home />}>
          <Route path="/" element={null} />
          <Route path="/3d" element={null} />
          <Route path="/table" element={<Navigate to={`/${window.location.hash}`} replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AdminHost />
    </BrowserRouter>
  );
}
