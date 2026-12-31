import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { EventsPage } from './EventsPage.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <header><Link to="/">Bilete la evenimente</Link></header>
      <main>
        <Routes>
          <Route path="/" element={<EventsPage />} />
          <Route path="*" element={<p>Pagina nu exista. <Link to="/">Vezi evenimentele</Link></p>} />
        </Routes>
      </main>
    </BrowserRouter>
  </StrictMode>,
);
