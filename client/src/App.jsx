import { Routes, Route } from 'react-router-dom';
import TVApp from './tv/TVApp.jsx';
import MobileApp from './mobile/MobileApp.jsx';
import JoinFlow from './mobile/JoinFlow.jsx';
import AdminApp from './admin/AdminApp.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/tv" element={<TVApp />} />
      <Route path="/hnic" element={<AdminApp />} />
      <Route path="/join/:token" element={<JoinFlow />} />
      <Route path="/*" element={<MobileApp />} />
    </Routes>
  );
}
