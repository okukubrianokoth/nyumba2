import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Eye, MessageCircle, Calendar, FileText, Home, Heart, Settings } from 'lucide-react';
import { usersAPI, propertiesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StatCard, AvatarInitials } from '../components/ui';
import PropertyCard from '../components/property/PropertyCard';
import { formatDistanceToNow } from 'date-fns';

export default function DashboardPage() {
  const { user, isLandlord, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => usersAPI.dashboard(),
    select: (res) => res.data.data,
  });

  if (isLoading) return (
    <div className="page" style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'60vh' }}>
      <div style={{ textAlign:'center' }}>
        <div className="spinner" style={{ width:36, height:36, borderWidth:3, color:'var(--terracotta)', margin:'0 auto 12px' }} />
        <p style={{ color:'var(--text-muted)' }}>Loading dashboard…</p>
      </div>
    </div>
  );

  const stats = data?.stats || {};

  return (
    <div className="page">
      {/* Header */}
      <div style={{ background:'var(--earth)', padding:'48px 80px 56px' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:16 }}>
          <div style={{ display:'flex', gap:18, alignItems:'center' }}>
            <AvatarInitials name={user?.full_name} src={user?.avatar_url} size="xl" />
            <div>
              <div style={{ fontSize:'0.75rem', color:'var(--gold)', fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase', marginBottom:6 }}>
                {user?.role === 'landlord' ? 'Landlord Dashboard' : user?.role === 'admin' ? 'Admin Dashboard' : 'Tenant Dashboard'}
              </div>
              <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'white', lineHeight:1.1 }}>
                Good day, {user?.full_name?.split(' ')[0]}
              </h1>
              <div style={{ marginTop:6, fontSize:'0.8rem', color:'rgba(245,236,215,0.6)', textTransform:'capitalize' }}>
                {user?.role}
              </div>
            </div>
          </div>
          <div style={{ display:'flex', gap:10 }}>
            {(isLandlord || isAdmin) && (
              <button onClick={() => navigate('/dashboard/add-property')}
                style={{ display:'flex', alignItems:'center', gap:8, padding:'11px 22px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:10, fontWeight:600, cursor:'pointer', fontSize:'0.9rem', transition:'all 0.2s' }}
                onMouseEnter={(e) => e.currentTarget.style.background='var(--terracotta-lt)'}
                onMouseLeave={(e) => e.currentTarget.style.background='var(--terracotta)'}>
                <Plus size={16} /> Add Property
              </button>
            )}
            <button onClick={() => navigate('/dashboard/settings')}
              style={{ width:42, height:42, border:'1.5px solid rgba(255,255,255,0.2)', borderRadius:10, background:'transparent', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', transition:'all 0.2s' }}
              onMouseEnter={(e) => e.currentTarget.style.background='rgba(255,255,255,0.1)'}
              onMouseLeave={(e) => e.currentTarget.style.background='transparent'}>
              <Settings size={18} color="rgba(245,236,215,0.7)" />
            </button>
          </div>
        </div>
      </div>

      <div style={{ padding:'40px 80px' }}>

        {/* Stats */}
        {isLandlord || isAdmin ? (
          <>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:16, marginBottom:48 }}>
              <StatCard icon="" label="Active Listings"   value={stats.active_listings   ?? 0} highlight />
              <StatCard icon="" label="Total Enquiries"   value={stats.total_enquiries   ?? 0} />
              <StatCard icon="" label="Avg Rating"        value={stats.avg_rating ? `${stats.avg_rating}` : 'N/A'} />
              <StatCard icon="" label="Pending Viewings"  value={stats.pending_viewings  ?? 0} />
              <StatCard icon="" label="Signed Agreements" value={stats.signed_agreements ?? 0} />
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:32 }}>
              {/* Recent enquiries */}
              <div>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
                  <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)' }}>Recent Enquiries</h2>
                  <Link to="/messages" style={{ fontSize:'0.82rem', color:'var(--terracotta)', fontWeight:600 }}>View all →</Link>
                </div>
                {data?.recent_enquiries?.length === 0 ? (
                  <div className="empty-state" style={{ padding:'40px 0' }}>
                    <div className="icon"></div>
                    <h3 style={{ fontSize:'1rem' }}>No enquiries yet</h3>
                    <p style={{ fontSize:'0.82rem' }}>Once tenants message you, they'll appear here</p>
                  </div>
                ) : (
                  <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                    {(data?.recent_enquiries || []).map((e) => (
                      <div key={e.id} onClick={() => navigate(`/messages/${e.id}`)}
                        style={{ display:'flex', gap:12, alignItems:'center', padding:'14px 16px', background:'white', border:'1px solid var(--cream-dk)', borderRadius:12, cursor:'pointer', transition:'all 0.2s' }}
                        onMouseEnter={(c) => { c.currentTarget.style.borderColor='var(--terracotta)'; c.currentTarget.style.transform='translateX(3px)'; }}
                        onMouseLeave={(c) => { c.currentTarget.style.borderColor='var(--cream-dk)'; c.currentTarget.style.transform='none'; }}>
                        <AvatarInitials name={e.tenant_name} src={e.tenant_avatar} size="sm" />
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontWeight:600, color:'var(--earth)', fontSize:'0.875rem' }}>{e.tenant_name}</div>
                          <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                            {e.property_title} · {e.neighborhood}
                          </div>
                          {e.last_message && <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:2, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{e.last_message}</div>}
                        </div>
                        {e.last_message_at && (
                          <span style={{ fontSize:'0.7rem', color:'var(--text-muted)', flexShrink:0 }}>
                            {formatDistanceToNow(new Date(e.last_message_at), { addSuffix:true })}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* My listings */}
              <div>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
                  <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)' }}>My Listings</h2>
                  <Link to="/dashboard/listings" style={{ fontSize:'0.82rem', color:'var(--terracotta)', fontWeight:600 }}>View all →</Link>
                </div>
                {data?.recent_properties?.length === 0 ? (
                  <div className="empty-state" style={{ padding:'40px 0' }}>
                    <div className="icon"></div>
                    <h3 style={{ fontSize:'1rem' }}>No listings yet</h3>
                    <button onClick={() => navigate('/dashboard/add-property')}
                      style={{ marginTop:12, padding:'9px 20px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:8, fontWeight:600, cursor:'pointer', fontSize:'0.875rem' }}>
                      + Add First Property
                    </button>
                  </div>
                ) : (
                  <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                    {(data?.recent_properties || []).map((p) => (
                      <div key={p.id}
                        style={{ display:'flex', gap:12, alignItems:'center', padding:'14px 16px', background:'white', border:'1px solid var(--cream-dk)', borderRadius:12 }}>
                        <div style={{ width:50, height:50, borderRadius:10, background:'var(--earth)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.4rem', flexShrink:0 }}></div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontWeight:600, color:'var(--earth)', fontSize:'0.875rem', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.title}</div>
                          <div style={{ fontSize:'0.75rem', color:'var(--text-muted)' }}>{p.neighborhood} · KSh {Number(p.rent_amount).toLocaleString()}/mo</div>
                          <div style={{ display:'flex', gap:8, marginTop:4, flexWrap:'wrap' }}>
                            <span style={{ fontSize:'0.68rem', fontWeight:700, background: p.status==='active' ? 'rgba(92,122,90,0.1)' : 'rgba(212,168,83,0.15)', color: p.status==='active' ? 'var(--sage)' : '#b8860b', padding:'2px 8px', borderRadius:4 }}>
                              {p.status === 'active' ? '● Active' : p.status === 'pending_review' ? 'Pending' : p.status}
                            </span>
                            <span style={{ fontSize:'0.68rem', color:'var(--text-muted)' }}><Eye size={10} style={{ verticalAlign:'middle' }} /> {p.view_count}</span>
                          </div>
                        </div>
                        <div style={{ display:'flex', gap:6 }}>
                          <Link to={`/property/${p.id}`} style={{ width:32, height:32, borderRadius:8, border:'1.5px solid var(--border)', background:'white', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', transition:'all 0.2s' }}
                            onMouseEnter={(e) => { e.currentTarget.style.background='var(--earth)'; e.currentTarget.style.borderColor='var(--earth)'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background='white'; e.currentTarget.style.borderColor='var(--border)'; }}>
                            <Eye size={14} color="inherit" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          // TENANT DASHBOARD
          <>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:48 }}>
              <StatCard icon="" label="Saved Homes"         value={stats.saved_homes         ?? 0} highlight />
              <StatCard icon="" label="Conversations"       value={stats.active_conversations ?? 0} />
              <StatCard icon="" label="Pending Viewings"    value={stats.pending_viewings     ?? 0} />
              <StatCard icon="" label="My Agreements"       value={stats.my_agreements        ?? 0} />
            </div>

            {/* Quick Actions */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:40 }}>
              {[
                { icon:<Home size={22}/>,       label:'Browse Homes',  to:'/browse',                 color:'var(--terracotta)' },
                { icon:<MessageCircle size={22}/>,label:'My Messages', to:'/messages',               color:'var(--sky)' },
                { icon:<Calendar size={22}/>,   label:'Viewings',      to:'/dashboard/viewings',     color:'var(--sage)' },
                { icon:<FileText size={22}/>,   label:'Agreements',    to:'/dashboard/agreements',   color:'var(--gold)' },
              ].map((action) => (
                <Link key={action.to} to={action.to}
                  style={{ padding:'24px 20px', background:'white', border:'1px solid var(--cream-dk)', borderRadius:14, textAlign:'center', textDecoration:'none', transition:'all 0.2s', display:'block' }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor=action.color; e.currentTarget.style.transform='translateY(-3px)'; e.currentTarget.style.boxShadow=`0 8px 24px rgba(0,0,0,0.08)`; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--cream-dk)'; e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='none'; }}>
                  <div style={{ color:action.color, display:'flex', justifyContent:'center', marginBottom:10 }}>{action.icon}</div>
                  <div style={{ fontWeight:700, color:'var(--earth)', fontSize:'0.875rem' }}>{action.label}</div>
                </Link>
              ))}
            </div>

            {/* Recent activity */}
            <div>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
                <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)' }}>Recent Activity</h2>
                <Link to="/messages" style={{ fontSize:'0.82rem', color:'var(--terracotta)', fontWeight:600 }}>View messages →</Link>
              </div>
              {data?.recent_activity?.length === 0 ? (
                  <div className="empty-state" style={{ padding:'40px 0' }}>
                    <div className="icon"></div>
                  <h3>Start your home search</h3>
                  <p>Browse listings and message landlords to get started</p>
                  <Link to="/browse" style={{ marginTop:16, display:'inline-block', padding:'10px 24px', background:'var(--terracotta)', color:'white', borderRadius:9, fontWeight:600 }}>Browse Homes</Link>
                </div>
              ) : (
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                  {(data?.recent_activity || []).map((a) => (
                    <div key={a.id} onClick={() => navigate(`/messages/${a.id}`)}
                      style={{ display:'flex', gap:12, padding:'14px 16px', background:'white', border:'1px solid var(--cream-dk)', borderRadius:12, cursor:'pointer', transition:'all 0.2s' }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.transform='translateY(-2px)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--cream-dk)'; e.currentTarget.style.transform='none'; }}>
                      <div style={{ width:46, height:46, borderRadius:10, background:'var(--cream)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', flexShrink:0 }}></div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontWeight:600, color:'var(--earth)', fontSize:'0.875rem', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.property_title}</div>
                        <div style={{ fontSize:'0.75rem', color:'var(--text-muted)' }}>{a.landlord_name} · KSh {Number(a.rent_amount).toLocaleString()}/mo</div>
                        {a.last_message && <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:2, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.last_message}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
