import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Shield, Users, Home, Flag, FileCheck, AlertTriangle } from 'lucide-react';
import { adminAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StatCard, Button, Tabs, AvatarInitials } from '../components/ui';
import toast from 'react-hot-toast';

export default function AdminPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('dashboard');

  const { data: dash } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => adminAPI.dashboard(),
    select: (res) => res.data.data,
    enabled: user?.role === 'admin',
  });

  const { data: pendingListings } = useQuery({
    queryKey: ['admin-listings'],
    queryFn: () => adminAPI.pendingListings(),
    select: (res) => res.data.data.properties,
    enabled: activeTab === 'listings',
  });

  const { data: flags } = useQuery({
    queryKey: ['admin-flags'],
    queryFn: () => adminAPI.flags(),
    select: (res) => res.data.data.properties,
    enabled: activeTab === 'flags',
  });

  const { data: usersData } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminAPI.users({ limit:20 }),
    select: (res) => res.data.data,
    enabled: activeTab === 'users',
  });

  // Listing review mutation
  const listingMutation = useMutation({
    mutationFn: ({ id, action, reason }) => adminAPI.reviewListing(id, { action, rejection_reason:reason }),
      onSuccess: (_, { action }) => {
      queryClient.invalidateQueries(['admin-listings']);
      queryClient.invalidateQueries(['admin-dashboard']);
      toast.success(action === 'approve' ? 'Listing Approved & Live!' : 'Listing Rejected');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  // Flag resolve mutation
  const flagMutation = useMutation({
    mutationFn: ({ id, resolution }) => adminAPI.resolveFlag(id, { resolution }),
    onSuccess: () => { queryClient.invalidateQueries(['admin-flags']); toast.success('Flag resolved'); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  // Ban/unban mutation
  const banMutation = useMutation({
    mutationFn: ({ userId, ban }) => adminAPI.banUser(userId, { ban, reason: ban ? prompt('Reason for ban:') : undefined }),
    onSuccess: () => { queryClient.invalidateQueries(['admin-users']); toast.success('User status updated'); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  const stats = dash?.stats || {};

  const TABS = [
    { value:'dashboard', label:'Overview' },
    { value:'listings',  label:`Listings (${stats.pending_listings || 0})` },
    { value:'flags',     label:`Flags (${stats.open_flags || 0})` },
    { value:'users',     label:'Users' },
  ];

  return (
    <div className="page">
      {/* Header */}
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:16 }}>
          <Shield size={28} color="var(--gold)" />
          <div>
            <div style={{ fontSize:'0.75rem', color:'var(--gold)', fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase' }}>Admin Panel</div>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.9rem', fontWeight:900, color:'white' }}>Nyumba Control Centre</h1>
          </div>
        </div>
        <p style={{ color:'rgba(245,236,215,0.6)', fontSize:'0.875rem' }}>Manage listings, users, and platform safety.</p>
      </div>

      <div style={{ padding:'32px 80px' }}>
        <Tabs tabs={TABS} value={activeTab} onChange={setActiveTab} />

        {/* ── OVERVIEW ── */}
        {activeTab === 'dashboard' && (
          <>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(6,1fr)', gap:14, marginBottom:40 }}>
              <StatCard icon="" label="Total Users"       value={stats.total_users       ?? 0} />
              <StatCard icon="" label="Active Listings"   value={stats.active_listings   ?? 0} highlight />
              <StatCard icon="" label="Pending Listings"  value={stats.pending_listings  ?? 0} color={stats.pending_listings > 0 ? 'var(--terracotta)' : undefined} />
              <StatCard icon="" label="Open Flags"        value={stats.open_flags        ?? 0} color={stats.open_flags > 0 ? 'var(--terracotta)' : undefined} />
              <StatCard icon="" label="Signed Agreements" value={stats.signed_agreements ?? 0} />
            </div>

            {/* Recent users */}
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)', marginBottom:16 }}>Recent Signups</h2>
            <div style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:14, overflow:'hidden' }}>
              {(dash?.recent_users || []).map((u, i) => (
                <div key={u.id} style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 20px', borderBottom: i < (dash?.recent_users?.length-1) ? '1px solid var(--cream-dk)' : 'none' }}>
                  <AvatarInitials name={u.full_name} size="sm" />
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontWeight:600, color:'var(--earth)', fontSize:'0.875rem' }}>{u.full_name}</div>
                    <div style={{ fontSize:'0.75rem', color:'var(--text-muted)' }}>{u.phone} · {u.email || 'No email'}</div>
                  </div>
                  <span style={{ fontSize:'0.72rem', fontWeight:700, textTransform:'capitalize', padding:'3px 10px', borderRadius:20,
                    background: u.role === 'landlord' ? 'rgba(212,168,83,0.15)' : u.role === 'admin' ? 'rgba(196,85,42,0.1)' : 'rgba(74,127,165,0.1)',
                    color: u.role === 'landlord' ? '#8a6a00' : u.role === 'admin' ? 'var(--terracotta)' : 'var(--sky)' }}>
                    {u.role}
                  </span>
                  <span style={{ fontSize:'0.72rem', fontWeight:700, padding:'3px 10px', borderRadius:20,
                    background: u.kyc_status === 'verified' ? 'rgba(92,122,90,0.1)' : u.kyc_status === 'pending' ? 'rgba(212,168,83,0.15)' : 'rgba(122,104,85,0.1)',
                    color: u.kyc_status === 'verified' ? 'var(--sage)' : u.kyc_status === 'pending' ? '#8a6a00' : 'var(--text-muted)' }}>
                    {u.kyc_status}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── KYC REVIEW ── */}
        {activeTab === 'kyc' && (
          <div>
            <p style={{ color:'var(--text-muted)', marginBottom:24 }}>Review landlord identity documents before they can list properties.</p>
            {!pendingKYC ? (
              <div className="empty-state"><div className="icon" style={{ fontSize:'2rem' }}></div><p>Loading…</p></div>
            ) : pendingKYC.length === 0 ? (
              <div className="empty-state"><div className="icon"></div><h3>All clear!</h3><p>No pending KYC submissions.</p></div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                {pendingKYC.map((sub) => (
                  <div key={sub.id} style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:16, overflow:'hidden' }}>
                    <div style={{ padding:'20px 24px', borderBottom:'1px solid var(--cream-dk)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                      <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                        <AvatarInitials name={sub.full_name} size="md" />
                        <div>
                          <div style={{ fontWeight:700, color:'var(--earth)' }}>{sub.full_name}</div>
                          <div style={{ fontSize:'0.78rem', color:'var(--text-muted)' }}>{sub.phone} · {sub.email || 'No email'}</div>
                        </div>
                      </div>
                      <span style={{ fontSize:'0.72rem', fontWeight:700, padding:'4px 12px', borderRadius:20, background:'rgba(212,168,83,0.15)', color:'#8a6a00' }}>
                        {sub.kyc_status === 'under_review' ? 'Under Review' : 'Pending'}
                      </span>
                    </div>
                    <div style={{ padding:'20px 24px' }}>
                      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:20 }}>
                        <div>
                          <div style={{ fontSize:'0.7rem', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.06em', color:'var(--text-muted)', marginBottom:4 }}>National ID #</div>
                          <div style={{ fontWeight:600, color:'var(--earth)' }}>{sub.national_id_number || 'Not provided'}</div>
                        </div>
                        <div>
                          <div style={{ fontSize:'0.7rem', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.06em', color:'var(--text-muted)', marginBottom:4 }}>ID Document</div>
                          {sub.national_id_doc_url
                            ? <a href={sub.national_id_doc_url} target="_blank" rel="noopener noreferrer" style={{ color:'var(--terracotta)', fontSize:'0.875rem', fontWeight:600 }}>View Document →</a>
                            : <span style={{ color:'var(--text-muted)', fontSize:'0.875rem' }}>Not uploaded</span>}
                        </div>
                      </div>
                      <div style={{ display:'flex', gap:10 }}>
                        <button onClick={() => kycMutation.mutate({ userId:sub.id, action:'approve' })}
                          style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 20px', background:'var(--sage)', color:'white', border:'none', borderRadius:9, fontWeight:700, cursor:'pointer', fontSize:'0.875rem' }}>
                          Approve KYC
                        </button>
                        <button onClick={() => { const r = window.prompt('Reason for rejection:'); if (r) kycMutation.mutate({ userId:sub.id, action:'reject', reason:r }); }}
                          style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 20px', background:'rgba(192,57,43,0.1)', color:'#c0392b', border:'1px solid rgba(192,57,43,0.25)', borderRadius:9, fontWeight:700, cursor:'pointer', fontSize:'0.875rem' }}>
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── PENDING LISTINGS ── */}
        {activeTab === 'listings' && (
          <div>
            <p style={{ color:'var(--text-muted)', marginBottom:24 }}>Review and approve or reject property listings before they go live.</p>
            {!pendingListings ? (
              <div className="empty-state"><div className="icon"></div><p>Loading…</p></div>
            ) : pendingListings.length === 0 ? (
              <div className="empty-state"><div className="icon"></div><h3>All clear!</h3><p>No pending listings.</p></div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
                {pendingListings.map((p) => (
                  <div key={p.id} style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:14, padding:'20px 24px' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:16, flexWrap:'wrap' }}>
                      <div style={{ flex:1 }}>
                        <div style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', fontSize:'1.05rem', marginBottom:6 }}>{p.title}</div>
                        <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', display:'flex', gap:14, flexWrap:'wrap' }}>
                          <span>{p.neighborhood}, {p.city}</span>
                          <span>KSh {Number(p.rent_amount).toLocaleString()}/mo</span>
                          <span>{p.landlord_name} ({p.landlord_phone})</span>
                          <span style={{ color: p.landlord_kyc === 'verified' ? 'var(--sage)' : 'orange', fontWeight:600 }}>
                            {p.landlord_kyc === 'verified' ? 'KYC Verified' : 'KYC: ' + p.landlord_kyc}
                          </span>
                        </div>
                        {p.description && <p style={{ marginTop:8, fontSize:'0.85rem', color:'var(--text-muted)', lineHeight:1.6, maxWidth:600 }}>{p.description.substring(0, 200)}{p.description.length > 200 ? '…' : ''}</p>}
                      </div>
                      <div style={{ display:'flex', gap:8 }}>
                        <a href={`/property/${p.id}`} target="_blank" rel="noopener noreferrer"
                          style={{ padding:'8px 14px', border:'1.5px solid var(--border)', borderRadius:8, fontSize:'0.8rem', fontWeight:600, color:'var(--text-muted)', textDecoration:'none' }}>
                          Preview
                        </a>
                        <button onClick={() => listingMutation.mutate({ id:p.id, action:'approve' })}
                          style={{ padding:'8px 16px', background:'var(--sage)', color:'white', border:'none', borderRadius:8, fontWeight:700, cursor:'pointer', fontSize:'0.8rem' }}>
                          Approve
                        </button>
                        <button onClick={() => { const r = window.prompt('Reason for rejection:'); if (r) listingMutation.mutate({ id:p.id, action:'reject', reason:r }); }}
                          style={{ padding:'8px 14px', background:'rgba(192,57,43,0.1)', color:'#c0392b', border:'1px solid rgba(192,57,43,0.25)', borderRadius:8, fontWeight:700, cursor:'pointer', fontSize:'0.8rem' }}>
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── FLAGS ── */}
        {activeTab === 'flags' && (
          <div>
            <p style={{ color:'var(--text-muted)', marginBottom:24 }}>Investigate flagged listings and take appropriate action.</p>
            {!flags ? (
              <div className="empty-state"><div className="icon"></div><p>Loading…</p></div>
            ) : flags.length === 0 ? (
              <div className="empty-state"><div className="icon"></div><h3>All clear!</h3><p>No flagged listings.</p></div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
                {flags.map((p) => (
                  <div key={p.id} style={{ background:'white', border:'1.5px solid rgba(196,85,42,0.2)', borderRadius:14, padding:'20px 24px' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:16, flexWrap:'wrap' }}>
                      <div style={{ flex:1 }}>
                        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
                          <AlertTriangle size={16} color="var(--terracotta)" />
                          <span style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', fontSize:'1.05rem' }}>{p.title}</span>
                          <span style={{ background:'rgba(196,85,42,0.1)', color:'var(--terracotta)', fontSize:'0.72rem', fontWeight:700, padding:'3px 10px', borderRadius:20 }}>
                            {p.flag_count} flag{p.flag_count !== 1 ? 's' : ''}
                          </span>
                        </div>
                        <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginBottom:10 }}>{p.neighborhood} · By: {p.landlord_name}</div>
                        {(p.flags || []).map((f, i) => (
                          <div key={i} style={{ padding:'8px 12px', background:'rgba(196,85,42,0.05)', borderRadius:8, marginBottom:6, fontSize:'0.82rem' }}>
                            <strong style={{ color:'var(--terracotta)' }}>{f.reason}</strong>
                            {f.description && <span style={{ color:'var(--text-muted)' }}> — {f.description}</span>}
                          </div>
                        ))}
                      </div>
                      <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                        <button onClick={() => flagMutation.mutate({ id:p.id, resolution:'clear' })}
                          style={{ padding:'8px 14px', background:'rgba(92,122,90,0.1)', color:'var(--sage)', border:'1px solid rgba(92,122,90,0.25)', borderRadius:8, fontWeight:700, cursor:'pointer', fontSize:'0.8rem' }}>
                          Clear — Keep Live
                        </button>
                        <button onClick={() => flagMutation.mutate({ id:p.id, resolution:'remove' })}
                          style={{ padding:'8px 14px', background:'rgba(192,57,43,0.1)', color:'#c0392b', border:'1px solid rgba(192,57,43,0.25)', borderRadius:8, fontWeight:700, cursor:'pointer', fontSize:'0.8rem' }}>
                          Remove Listing
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── USERS ── */}
        {activeTab === 'users' && (
          <div>
            <p style={{ color:'var(--text-muted)', marginBottom:24 }}>Manage all registered users.</p>
            {!usersData ? (
              <div className="empty-state"><div className="icon"></div><p>Loading…</p></div>
            ) : (
              <div style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:14, overflow:'hidden' }}>
                <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--cream-dk)', background:'var(--cream)', display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 80px', gap:12, fontSize:'0.72rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', color:'var(--text-muted)' }}>
                  <span>User</span><span>Role</span><span>KYC</span><span>Joined</span><span>Action</span>
                </div>
                {(usersData?.users || []).map((u) => (
                  <div key={u.id} style={{ padding:'14px 20px', borderBottom:'1px solid var(--cream-dk)', display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 80px', gap:12, alignItems:'center' }}>
                    <div style={{ display:'flex', gap:10, alignItems:'center', minWidth:0 }}>
                      <AvatarInitials name={u.full_name} size="sm" />
                      <div style={{ minWidth:0 }}>
                        <div style={{ fontWeight:600, color: u.is_banned ? '#c0392b' : 'var(--earth)', fontSize:'0.875rem', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                          {u.full_name}
                        </div>
                        <div style={{ fontSize:'0.72rem', color:'var(--text-muted)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{u.phone}</div>
                      </div>
                    </div>
                    <span style={{ fontSize:'0.78rem', textTransform:'capitalize', fontWeight:600, color: u.role==='admin' ? 'var(--terracotta)' : u.role==='landlord' ? '#8a6a00' : 'var(--sky)' }}>
                      {u.role}
                    </span>
                    <span style={{ fontSize:'0.75rem', fontWeight:600, color: u.kyc_status==='verified' ? 'var(--sage)' : 'var(--text-muted)' }}>
                      {u.kyc_status === 'verified' ? 'Verified' : u.kyc_status}
                    </span>
                    <span style={{ fontSize:'0.75rem', color:'var(--text-muted)' }}>
                      {u.created_at ? new Date(u.created_at).toLocaleDateString('en-KE', { day:'numeric', month:'short', year:'2-digit' }) : '—'}
                    </span>
                    <button onClick={() => banMutation.mutate({ userId:u.id, ban:!u.is_banned })}
                      style={{ padding:'5px 10px', background: u.is_banned ? 'rgba(92,122,90,0.1)' : 'rgba(192,57,43,0.08)', color: u.is_banned ? 'var(--sage)' : '#c0392b', border:`1px solid ${u.is_banned ? 'rgba(92,122,90,0.25)' : 'rgba(192,57,43,0.2)'}`, borderRadius:7, fontSize:'0.72rem', fontWeight:700, cursor:'pointer' }}>
                      {u.is_banned ? 'Unban' : 'Ban'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
