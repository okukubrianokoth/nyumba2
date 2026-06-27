import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { propertiesAPI, messagesAPI } from '../../services/api';
import PropertyCard from '../property/PropertyCard';
import { AvatarInitials } from '../ui';
import { format } from 'date-fns';

// ── PROTECTED ROUTE ───────────────────────────────────
export function ProtectedRoute({ children, roles }) {
  const { user, loading, isLoggedIn } = useAuth();
  const location = useLocation();

  if (loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--white)' }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.8rem', fontWeight:900, color:'var(--earth)', marginBottom:16 }}>
          Nyumb<span style={{ color:'var(--terracotta)' }}>a</span>
        </div>
        <div className="spinner" style={{ width:32, height:32, borderWidth:3, color:'var(--terracotta)', margin:'0 auto' }} />
      </div>
    </div>
  );

  if (!isLoggedIn) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

// ── SAVED HOMES PAGE ──────────────────────────────────
export function SavedHomesPage() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['saved-properties'],
    queryFn: () => propertiesAPI.getSaved(),
    select: (res) => res.data.data.properties,
  });

  return (
    <div className="page">
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'white' }}>
          Saved Homes
        </h1>
        <p style={{ color:'rgba(245,236,215,0.65)', marginTop:8 }}>
          {isLoading ? 'Loading…' : `${data?.length || 0} saved home${data?.length !== 1 ? 's' : ''}`}
        </p>
      </div>

      <div style={{ padding:'40px 80px' }}>
        {isLoading ? (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:24 }}>
            {[1,2,3].map(i => (
              <div key={i} style={{ background:'white', borderRadius:18, overflow:'hidden', height:320 }}>
                <div style={{ height:180, background:'var(--cream-dk)' }} />
                <div style={{ padding:18 }}>
                  <div style={{ height:14, background:'var(--cream-dk)', borderRadius:7, marginBottom:10 }} />
                  <div style={{ height:18, background:'var(--cream-dk)', borderRadius:7, width:'60%' }} />
                </div>
              </div>
            ))}
          </div>
        ) : !data?.length ? (
          <div className="empty-state" style={{ marginTop:60 }}>
            <div className="icon"></div>
            <h3>No saved homes yet</h3>
            <p>Tap the heart icon on any listing to save it here for later.</p>
            <a href="/browse"
              style={{ display:'inline-block', marginTop:20, padding:'10px 24px', background:'var(--terracotta)', color:'white', borderRadius:9, fontWeight:600, textDecoration:'none' }}>
              Browse Homes
            </a>
          </div>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:24 }}>
            {data.map(p => (
              <PropertyCard
                key={p.id}
                property={{ ...p, is_saved: true }}
                onSaveToggle={() => refetch()}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── VIEWINGS PAGE ─────────────────────────────────────
export function ViewingsPage() {
  const { user, isLandlord } = useAuth();

  // We fetch conversations and find viewings from the messages API
  const { data: viewingsData, isLoading, refetch } = useQuery({
    queryKey: ['viewings'],
    queryFn: async () => {
      // Use raw axios since we don't have a dedicated viewings list endpoint exposed
      const { default: api } = await import('../../services/api');
      return api.get('/messages/conversations');
    },
    select: (res) => res.data.data.conversations,
  });

  const conversations = viewingsData || [];

  return (
    <div className="page">
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'white' }}>
          Viewing Requests
        </h1>
        <p style={{ color:'rgba(245,236,215,0.65)', marginTop:8 }}>
          {isLandlord ? 'Manage viewing requests from prospective tenants' : 'Your scheduled property viewings'}
        </p>
      </div>

      <div style={{ padding:'40px 80px' }}>
        {isLoading ? (
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {[1,2,3].map(i => <div key={i} style={{ height:90, background:'var(--cream)', borderRadius:12 }} />)}
          </div>
        ) : conversations.length === 0 ? (
          <div className="empty-state" style={{ marginTop:60 }}>
            <div className="icon"></div>
            <h3>No viewings yet</h3>
            <p>{isLandlord ? 'Viewing requests will appear here once tenants schedule visits.' : 'Request viewings from property listings to see them here.'}</p>
            <a href="/browse"
              style={{ display:'inline-block', marginTop:20, padding:'10px 24px', background:'var(--terracotta)', color:'white', borderRadius:9, fontWeight:600, textDecoration:'none' }}>
              Browse Homes
            </a>
          </div>
        ) : (
          <div>
            <div style={{ background:'rgba(212,168,83,0.1)', border:'1px solid rgba(212,168,83,0.3)', borderRadius:12, padding:'14px 18px', marginBottom:24, fontSize:'0.875rem', color:'#8a6a00' }}>
              To request a viewing, go to any property page and click "Request Viewing". Viewings are coordinated through your messages.
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              {conversations.map((c) => {
                const otherName = isLandlord ? c.tenant_name : c.landlord_name;
                return (
                  <a key={c.id} href={`/messages/${c.id}`}
                    style={{ display:'flex', gap:14, alignItems:'center', padding:'18px 20px', background:'white', border:'1px solid var(--cream-dk)', borderRadius:13, textDecoration:'none', transition:'all 0.2s' }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.transform='translateX(4px)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--cream-dk)'; e.currentTarget.style.transform='none'; }}>
                    <div style={{ width:46, height:46, borderRadius:12, background:'var(--cream)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.4rem', flexShrink:0 }}>
                      
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:700, color:'var(--earth)', fontSize:'0.9rem', marginBottom:2 }}>{c.property_title}</div>
                      <div style={{ fontSize:'0.78rem', color:'var(--text-muted)' }}>
                        {isLandlord ? `Requested by: ${otherName}` : `Landlord: ${otherName}`} · {c.neighborhood}
                      </div>
                    </div>
                    <div style={{ fontSize:'0.78rem', color:'var(--terracotta)', fontWeight:600 }}>
                      View in Messages →
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
