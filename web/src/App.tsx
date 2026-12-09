import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Home } from './jury/Home';
import { Login } from './jury/Login';
import { ParticipantList } from './jury/ParticipantList';
import { Scoring } from './jury/Scoring';
import { Transmitted } from './jury/Transmitted';
import { Finish } from './jury/Finish';
import { PublicResults } from './jury/PublicResults';
import { DemoBanner } from './lib/app';

// L'administration est chargée à part : l'application jury reste légère sur tablette.
const Admin = lazy(() => import('./admin/AdminApp'));

export function App() {
  return (
    <>
      <DemoBanner />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/c/:cid/login" element={<Login />} />
        <Route path="/c/:cid/participants" element={<ParticipantList />} />
        <Route path="/c/:cid/p/:pid" element={<Scoring />} />
        <Route path="/c/:cid/p/:pid/transmis" element={<Transmitted />} />
        <Route path="/c/:cid/fin" element={<Finish />} />
        <Route path="/resultats/:cid" element={<PublicResults />} />
        <Route path="/admin/*" element={<Suspense fallback={<div className="center-page">…</div>}><Admin /></Suspense>} />
        <Route path="*" element={<Home />} />
      </Routes>
    </>
  );
}
