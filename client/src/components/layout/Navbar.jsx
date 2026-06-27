import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Bell, Menu, X, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { notificationsAPI } from '../../services/api';
import { AvatarInitials } from '../ui';
import toast from 'react-hot-toast';

export default function Navbar() {
  const { user, isLoggedIn, isLandlord, isAdmin, logout } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const [scrolled, setScrolled]     = useState(false);
  const [menuOpen, setMenuOpen]     = useState(false);
  const [dropOpen, setDropOpen]     = useState(false);
  const [unread,   setUnread]       = useState(0);
  const dropRef = useRef(null);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    notificationsAPI.list()
      .then(({ data }) => setUnread(data.data.unread_count))
      .catch(() => {});
  }, [isLoggedIn, location.pathname]);

  useEffect(() => {
    const handler = (e) => { if (dropRef.current && !dropRef.current.contains(e.target)) setDropOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out. See you soon!');
    navigate('/');
  };

  const navLinks = [
    { to:'/browse',       label:'Browse Homes' },
    { to:'/how-it-works', label:'How It Works' },
    { to:'/trust',        label:'Safety & Trust' },
  ];

  return (
    <>
      <nav style={{
        position:'fixed', top:0, left:0, right:0, zIndex:100,
        height:72, padding:'0 40px',
        display:'flex', alignItems:'center', justifyContent:'space-between',
        background: scrolled ? 'rgba(253,250,245,0.96)' : 'rgba(253,250,245,0.92)',
        backdropFilter:'blur(20px)',
        borderBottom:`1px solid ${scrolled ? 'var(--cream-dk)' : 'var(--border)'}`,
        boxShadow: scrolled ? '0 2px 20px rgba(26,18,8,0.08)' : 'none',
        transition:'all 0.3s',
      }}>
        {/* Logo */}
        <Link to="/" style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.6rem', fontWeight:900, color:'var(--earth)', letterSpacing:'-0.02em' }}>
          Nyumb<span style={{ color:'var(--terracotta)' }}>a</span>
        </Link>

        {/* Desktop links */}
        <ul style={{ display:'flex', gap:32, listStyle:'none', alignItems:'center' }} className="hide-mobile">
          {navLinks.map((l) => (
            <li key={l.to}>
              <Link
                to={l.to}
                style={{
                  fontSize:'0.9rem', fontWeight:500,
                  color: location.pathname === l.to ? 'var(--terracotta)' : 'var(--text-muted)',
                  transition:'color 0.2s',
                }}
                onMouseEnter={(e) => e.target.style.color = 'var(--terracotta)'}
                onMouseLeave={(e) => e.target.style.color = location.pathname === l.to ? 'var(--terracotta)' : 'var(--text-muted)'}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* CTA */}
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          {isLoggedIn ? (
            <>
              {/* Notifications bell */}
              <button
                onClick={() => navigate('/notifications')}
                style={{ position:'relative', width:40, height:40, borderRadius:10, border:'1.5px solid var(--border)', background:'white', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', transition:'all 0.2s' }}
                onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--terracotta)'}
                onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border)'}
              >
                <Bell size={18} color="var(--text-muted)" />
                {unread > 0 && (
                  <span style={{ position:'absolute', top:-4, right:-4, background:'var(--terracotta)', color:'white', borderRadius:'50%', width:18, height:18, fontSize:'0.65rem', fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center' }}>
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>

              {/* Add property (landlord/admin) */}
              {(isLandlord || isAdmin) && (
                <button
                  onClick={() => navigate('/dashboard/add-property')}
                  style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 18px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:10, fontSize:'0.875rem', fontWeight:600, cursor:'pointer', transition:'all 0.2s' }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'var(--terracotta-lt)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'var(--terracotta)'}
                >
                  <Plus size={16} /> Add Property
                </button>
              )}

              {/* User avatar dropdown */}
              <div ref={dropRef} style={{ position:'relative' }}>
                <button
                  onClick={() => setDropOpen(!dropOpen)}
                  style={{ display:'flex', alignItems:'center', gap:8, padding:'7px 14px', background:'var(--cream)', border:'1.5px solid var(--cream-dk)', borderRadius:10, cursor:'pointer', fontSize:'0.875rem', fontWeight:600, color:'var(--earth)', transition:'all 0.2s' }}
                  onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--terracotta)'}
                  onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--cream-dk)'}
                >
                  <AvatarInitials name={user?.full_name} src={user?.avatar_url} size="sm" />
                  <span className="hide-mobile">{user?.full_name?.split(' ')[0]}</span>
                  <span style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>▾</span>
                </button>

                {dropOpen && (
                  <div style={{
                    position:'absolute', right:0, top:'calc(100% + 8px)',
                    background:'white', border:'1.5px solid var(--border)',
                    borderRadius:14, padding:8, minWidth:220,
                    boxShadow:'0 8px 32px rgba(26,18,8,0.12)', zIndex:200,
                    animation:'fadeUp 0.2s ease',
                  }}>
                    {/* User info */}
                    <div style={{ padding:'12px 16px', borderBottom:'1px solid var(--cream-dk)', marginBottom:8 }}>
                      <div style={{ fontWeight:700, color:'var(--earth)', fontSize:'0.9rem' }}>{user?.full_name}</div>
                      <div style={{ fontSize:'0.73rem', color:'var(--text-muted)', marginTop:2, display:'flex', alignItems:'center', gap:6, textTransform:'capitalize' }}>
                        <span>{user?.role}</span>
                        {user?.kyc_status === 'verified'
                          ? <span style={{ color:'var(--sage)', fontWeight:600 }}>· Verified</span>
                          : <span style={{ color:'#b8860b', fontWeight:600 }}>· Pending KYC</span>}
                      </div>
                    </div>

                    {[
                      { to:'/dashboard',           icon:'', label:'Dashboard' },
                      ...(isLandlord || isAdmin ? [{ to:'/dashboard/listings', icon:'', label:'My Listings' }] : []),
                      { to:'/dashboard/saved',     icon:'', label:'Saved Homes' },
                      { to:'/messages',            icon:'', label:'Messages' },
                      { to:'/dashboard/viewings',  icon:'', label:'Viewings' },
                      { to:'/dashboard/agreements',icon:'', label:'Agreements' },
                      ...(isAdmin ? [{ to:'/admin', icon:'', label:'Admin Panel', highlight:true }] : []),
                    ].map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setDropOpen(false)}
                        style={{
                          display:'flex', alignItems:'center', gap:10,
                          padding:'10px 16px', borderRadius:8, textDecoration:'none',
                          fontSize:'0.875rem', color: item.highlight ? 'var(--terracotta)' : 'var(--text)',
                          fontWeight: item.highlight ? 700 : 500,
                          transition:'background 0.15s',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--cream)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <span>{item.icon}</span> {item.label}
                      </Link>
                    ))}

                    <div style={{ borderTop:'1px solid var(--cream-dk)', marginTop:8, paddingTop:8 }}>
                      <button
                        onClick={handleLogout}
                        style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'10px 16px', borderRadius:8, border:'none', background:'transparent', cursor:'pointer', fontSize:'0.875rem', color:'#c0392b', fontWeight:500, transition:'background 0.15s' }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#fff5f5'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        Log Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                to="/login"
                style={{ padding:'9px 20px', border:'1.5px solid var(--border)', borderRadius:9, fontSize:'0.875rem', fontWeight:600, color:'var(--text-muted)', transition:'all 0.2s' }}
                onMouseEnter={(e) => { e.target.style.borderColor='var(--terracotta)'; e.target.style.color='var(--terracotta)'; }}
                onMouseLeave={(e) => { e.target.style.borderColor='var(--border)'; e.target.style.color='var(--text-muted)'; }}
              >
                Log In
              </Link>
              <Link
                to="/register"
                style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 20px', background:'var(--terracotta)', color:'white', borderRadius:9, fontSize:'0.875rem', fontWeight:600, transition:'all 0.2s' }}
                onMouseEnter={(e) => e.currentTarget.style.background='var(--terracotta-lt)'}
                onMouseLeave={(e) => e.currentTarget.style.background='var(--terracotta)'}
              >
                List Your House
              </Link>
            </>
          )}

          {/* Mobile menu toggle */}
          <button
            className="show-mobile"
            onClick={() => setMenuOpen(!menuOpen)}
            style={{ width:40, height:40, display:'none', alignItems:'center', justifyContent:'center', border:'1.5px solid var(--border)', borderRadius:9, background:'white', cursor:'pointer' }}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div style={{
          position:'fixed', top:72, left:0, right:0, zIndex:99,
          background:'white', borderBottom:'1px solid var(--cream-dk)',
          padding:24, boxShadow:'0 8px 32px rgba(26,18,8,0.1)',
        }}>
          {navLinks.map((l) => (
            <Link key={l.to} to={l.to} onClick={() => setMenuOpen(false)}
              style={{ display:'block', padding:'14px 0', borderBottom:'1px solid var(--cream-dk)', color:'var(--text)', fontWeight:500 }}>
              {l.label}
            </Link>
          ))}
          {!isLoggedIn && (
            <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:16 }}>
              <Link to="/login" onClick={() => setMenuOpen(false)} style={{ padding:'12px', textAlign:'center', border:'1.5px solid var(--border)', borderRadius:9, fontWeight:600, color:'var(--text-muted)' }}>Log In</Link>
              <Link to="/register" onClick={() => setMenuOpen(false)} style={{ padding:'12px', textAlign:'center', background:'var(--terracotta)', color:'white', borderRadius:9, fontWeight:600 }}>List Your House</Link>
            </div>
          )}
        </div>
      )}

      <style>{`
        @media (max-width:768px) {
          .hide-mobile { display:none !important; }
          .show-mobile { display:flex !important; }
        }
      `}</style>
    </>
  );
}
