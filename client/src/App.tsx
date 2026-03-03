// Main App component - CodeMap isometric office visualization
import { BrowserRouter, Routes, Route } from 'react-router-dom';

// Placeholder until IsometricOffice component is created (next bead)
function OfficePlaceholder() {
  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      backgroundColor: '#1a1a2e',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#e5e7eb',
      fontFamily: 'monospace',
      fontSize: '18px',
    }}>
      Isometric Office — loading...
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<OfficePlaceholder />} />
        <Route path="/hotel" element={<OfficePlaceholder />} />
      </Routes>
    </BrowserRouter>
  );
}
