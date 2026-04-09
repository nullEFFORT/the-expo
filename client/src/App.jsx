import { Routes, Route } from 'react-router-dom';
import TVApp from './tv/TVApp.jsx';
import MobileApp from './mobile/MobileApp.jsx';
import Register from './mobile/Register.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/tv" element={<TVApp />} />
      <Route path="/join/:token" element={<Register />} />
      <Route path="/*" element={<MobileApp />} />
    </Routes>
  );
}
