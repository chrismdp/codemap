// Main App component - CodeMap isometric office visualization
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import IsometricOffice from './components/IsometricOffice';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<IsometricOffice />} />
        <Route path="/hotel" element={<IsometricOffice />} />
      </Routes>
    </BrowserRouter>
  );
}
