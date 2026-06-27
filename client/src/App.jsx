import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

import { AuthProvider }   from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';

import Navbar from './components/layout/Navbar';

import HomePage     from './pages/HomePage';
import BrowsePage   from './pages/BrowsePage';
import PropertyPage from './pages/PropertyPage';
import MessagesPage from './pages/MessagesPage';
import DashboardPage from './pages/DashboardPage';
import AddPropertyPage from './pages/AddPropertyPage';
import AdminPage    from './pages/AdminPage';
import { AgreementsListPage, AgreementDetailPage } from './pages/AgreementsPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { NotificationsPage, MyListingsPage, SettingsPage } from './pages/UtilityPages';
import {
  ProtectedRoute, SavedHomesPage, ViewingsPage,
} from './components/auth/ProtectedRoute';

import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

// Simple static page wrapper for How It Works / Trust
function StaticPage({ title, children }) {
  return (
    <div className="page">
      <div style={{ background:'var(--earth)', padding:'48px 80px 56px' }}>
        <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2.2rem', fontWeight:900, color:'white' }}>{title}</h1>
      </div>
      <div style={{ maxWidth:860, margin:'0 auto', padding:'48px 80px' }}>{children}</div>
    </div>
  );
}

function HowItWorksPage() {
  const steps = [
    { n:'01', icon:'', title:'Search Your Area',        desc:'Use our powerful search to filter by neighborhood, price, property type, and amenities. Our map view shows exactly where each property is in Nairobi.' },
    { n:'02', icon:'', title:'Trust the Verified Badge', desc:'Every listing marked Verified has been reviewed by our admin team — property ownership documents confirmed.' },
    { n:'03', icon:'', title:'Message the Landlord',     desc:'Send your enquiry directly to the landlord through our secure in-app chat. Your phone number stays private until you both choose to share it.' },
    { n:'04', icon:'', title:'Schedule a Viewing',       desc:'Request a physical visit at a time that suits you. The landlord confirms or suggests an alternative. Reminders sent to both parties.' },
    { n:'05', icon:'', title:'Review the Agreement',     desc:'The landlord drafts the tenancy terms on Nyumba. Read every clause carefully before committing to anything.' },
    { n:'06', icon:'', title:'Sign Digitally',            desc:'Both parties sign with a typed e-signature — legally binding, fully logged, and accessible from your dashboard anytime.' },
  ];
  return (
    <StaticPage title="How Nyumba Works">
      <p style={{ fontSize:'1.05rem', color:'var(--text-muted)', lineHeight:1.8, marginBottom:48 }}>
        Nyumba eliminates the traditional middleman and replaces them with a transparent, fraud-resistant process that puts both tenants and landlords in control.
      </p>
      <div style={{ display:'flex', flexDirection:'column', gap:2, background:'var(--cream-dk)', borderRadius:20, overflow:'hidden' }}>
        {steps.map((s, i) => (
          <div key={s.n} style={{ background:'white', padding:'36px 40px', display:'flex', gap:28, alignItems:'flex-start', transition:'background 0.2s' }}
            onMouseEnter={(e) => e.currentTarget.style.background='#fffdf8'}
            onMouseLeave={(e) => e.currentTarget.style.background='white'}>
            <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'3.5rem', fontWeight:900, color:'var(--cream-dk)', lineHeight:1, flexShrink:0, width:80 }}>{s.n}</div>
            <div>
              <div style={{ fontSize:'1.8rem', marginBottom:10 }}>{s.icon}</div>
              <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.15rem', fontWeight:700, color:'var(--earth)', marginBottom:8 }}>{s.title}</h3>
              <p style={{ fontSize:'0.9rem', lineHeight:1.75, color:'var(--text-muted)' }}>{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </StaticPage>
  );
}

function TrustPage() {
  const features = [
    { icon:'', title:'Property Ownership Proof',      desc:'Utility bills, title deed copies, or estate association letters are required. We confirm the landlord has legal right to rent the property before approving.' },
    { icon:'', title:'Community Flagging System',     desc:'Every tenant can flag suspicious listings. Three flags automatically hides the listing and triggers an admin review.' },
    { icon:'', title:'Logged Conversations',          desc:'All chat messages are stored on our servers. If a dispute arises, both parties have a timestamped paper trail.' },
    { icon:'', title:'Transparent Agreements',        desc:'All tenancy terms are written, reviewed, and digitally signed on-platform.' },
    { icon:'', title:'Admin Review on Every Listing', desc:'No listing goes live without a human admin reviewing it.' },
  ];
  return (
    <StaticPage title="Safety & Trust">
      <p style={{ fontSize:'1.05rem', color:'var(--text-muted)', lineHeight:1.8, marginBottom:48 }}>
        Kenya's rental market has a trust problem. Fake landlords, double-renting, ghost listings, stolen deposits. We built Nyumba's entire architecture around preventing fraud.
      </p>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        {features.map((f) => (
          <div key={f.title} style={{ padding:'28px', background:'white', border:'1.5px solid var(--cream-dk)', borderRadius:16, transition:'all 0.2s' }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.transform='translateY(-3px)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(196,85,42,0.1)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--cream-dk)'; e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='none'; }}>
            <div style={{ fontSize:'2rem', marginBottom:14 }}>{f.icon}</div>
            <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.05rem', fontWeight:700, color:'var(--earth)', marginBottom:10 }}>{f.title}</h3>
            <p style={{ fontSize:'0.875rem', lineHeight:1.7, color:'var(--text-muted)' }}>{f.desc}</p>
          </div>
        ))}
      </div>
    </StaticPage>
  );
}

// 404 page
function NotFoundPage() {
  return (
    <div className="page" style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'80vh' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'6rem', fontWeight:900, color:'var(--cream-dk)', lineHeight:1, marginBottom:24 }}>404</div>
        <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.8rem', fontWeight:900, color:'var(--earth)', marginBottom:12 }}>Page Not Found</h1>
        <p style={{ color:'var(--text-muted)', marginBottom:28 }}>The page you're looking for doesn't exist or has moved.</p>
        <a href="/" style={{ padding:'12px 28px', background:'var(--terracotta)', color:'white', borderRadius:10, fontWeight:700, textDecoration:'none', fontSize:'0.95rem' }}>
          Go Home
        </a>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <Navbar />
            <Routes>
              {/* Public */}
              <Route path="/"             element={<HomePage />} />
              <Route path="/browse"       element={<BrowsePage />} />
              <Route path="/property/:id" element={<PropertyPage />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/trust"        element={<TrustPage />} />

              {/* Auth */}
              <Route path="/login"    element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Protected — any logged-in user */}
              <Route path="/messages"       element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
              <Route path="/messages/:convId" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
              <Route path="/notifications"  element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
              <Route path="/dashboard"      element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/dashboard/saved"     element={<ProtectedRoute><SavedHomesPage /></ProtectedRoute>} />
              <Route path="/dashboard/viewings"  element={<ProtectedRoute><ViewingsPage /></ProtectedRoute>} />
              <Route path="/dashboard/settings"  element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
              <Route path="/dashboard/agreements"       element={<ProtectedRoute><AgreementsListPage /></ProtectedRoute>} />
              <Route path="/dashboard/agreements/:id"   element={<ProtectedRoute><AgreementDetailPage /></ProtectedRoute>} />

              {/* Protected — landlord + admin only */}
              <Route path="/dashboard/listings"          element={<ProtectedRoute roles={['landlord','admin']}><MyListingsPage /></ProtectedRoute>} />
              <Route path="/dashboard/add-property"      element={<ProtectedRoute roles={['landlord','admin']}><AddPropertyPage /></ProtectedRoute>} />

              {/* Admin only */}
              <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminPage /></ProtectedRoute>} />

              {/* Redirects */}
              <Route path="/dashboard/listings/:id/edit" element={<ProtectedRoute roles={['landlord','admin']}><AddPropertyPage editMode /></ProtectedRoute>} />
              <Route path="/agreements/:id" element={<Navigate to="/dashboard/agreements/:id" replace />} />

              {/* 404 */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>

            <Toaster
              position="bottom-right"
              toastOptions={{
                duration: 3500,
                style: {
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  background: '#1a1208',
                  color: '#F5ECD7',
                  borderRadius: '12px',
                  padding: '14px 18px',
                  boxShadow: '0 8px 32px rgba(26,18,8,0.25)',
                  maxWidth: '380px',
                },
                success: {
                  iconTheme: { primary: '#5C7A5A', secondary: '#fff' },
                },
                error: {
                  iconTheme: { primary: '#C4552A', secondary: '#fff' },
                },
              }}
            />
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
