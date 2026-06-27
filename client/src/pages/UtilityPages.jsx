import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom'; // Import useEffect
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropzone } from 'react-dropzone';
import { Upload, Edit3, Eye, Trash2 } from 'lucide-react';
import { propertiesAPI, notificationsAPI } from '../services/api';
import { authAPI, usersAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Input, Select, Button, Textarea, AvatarInitials } from '../components/ui';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';

// ── KYC PAGE ─────────────────────────────────────────
export function KYCPage() {
  const { user, refreshUser, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);
  // If the ID is already verified or under review, don't show the encrypted string in the input
  const [nationalIdNum,  setNationalIdNum]  = useState(user?.kyc_status === 'verified' || user?.kyc_status === 'under_review' ? '********' : '');
  const [idFile,         setIdFile]         = useState(null);
  const [cameraFile,     setCameraFile]     = useState(null);
  const [cameraActive,   setCameraActive]   = useState(false);
  const [loading,        setLoading]        = useState(false);

  const videoRef  = useRef(null);
  const canvasRef = useRef(null);

  const onDropId    = (files) => { setIdFile(files[0]); };

  const { getRootProps: idRootProps,    getInputProps: idInputProps,    isDragActive: idDrag }    = useDropzone({ onDrop:onDropId,    accept:{'image/*':[],'application/pdf':[]}, maxFiles:1 });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nationalIdNum || nationalIdNum === '********') { toast.error('Please enter a valid National ID number'); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('national_id_number', nationalIdNum);
      if (idFile)    fd.append('national_id_doc', idFile);
      else if (cameraFile) fd.append('national_id_doc', cameraFile);
      await authAPI.uploadKYC(fd);
      await refreshUser();
      toast.success('Documents submitted! Review takes 24–48 hours.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
    } catch (err) {
      toast.error('Unable to access camera');
    }
  };

  const stopCamera = () => {
    const stream = videoRef.current?.srcObject;
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const captureFromCamera = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `camera-id-${Date.now()}.jpg`, { type: 'image/jpeg' });
      setCameraFile(file);
      setIdFile(null);
      setCameraActive(false);
      stopCamera();
    }, 'image/jpeg', 0.9);
  };

  const statusBg = { pending:'rgba(212,168,83,0.15)', under_review:'rgba(74,127,165,0.12)', verified:'rgba(92,122,90,0.12)', rejected:'rgba(192,57,43,0.1)' };
  const statusColor = { pending:'#8a6a00', under_review:'var(--sky)', verified:'var(--sage)', rejected:'#c0392b' };
  const statusMsg = {
    pending:      'Submit your documents below to begin verification.',
    under_review: 'Your documents are under review. We\'ll notify you within 24–48 hours.',
    verified:     'You are fully verified. Your listings show the Verified badge.',
    rejected:     `Documents rejected. Reason: ${user?.kyc_rejection_reason || 'Contact support.'}`,
  };

  return (
    <div className="page">
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <button onClick={() => window.history.back()} style={{ display:'flex', alignItems:'center', gap:6, color:'rgba(245,236,215,0.6)', background:'none', border:'none', cursor:'pointer', fontSize:'0.875rem', marginBottom:20 }}>
          ← Back
        </button>
        <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'white', marginBottom:8 }}>
          Identity Verification (KYC)
        </h1>
        <p style={{ color:'rgba(245,236,215,0.65)' }}>Verify your identity to list properties and build tenant trust.</p>
      </div>

      <div style={{ maxWidth:680, margin:'0 auto', padding:'40px 80px' }}>
        {/* Status banner */}
        <div style={{ padding:'16px 20px', background: statusBg[user?.kyc_status] || statusBg.pending, borderRadius:12, marginBottom:32, fontSize:'0.9rem', color: statusColor[user?.kyc_status] || statusColor.pending, fontWeight:500 }}>
          {statusMsg[user?.kyc_status] || statusMsg.pending}
        </div>

        <div style={{ marginBottom:24, padding:'16px 20px', background:'rgba(92,122,90,0.08)', border:'1px solid rgba(92,122,90,0.16)', borderRadius:12, color:'var(--earth)', fontSize:'0.9rem', lineHeight:1.6 }}>
          Upload your National ID first. Once submitted, our team will review your identity manually to verify your account.
        </div>

        {user?.kyc_status !== 'verified' && (
          <form onSubmit={handleSubmit}>
            <div style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:16, padding:28, marginBottom:20 }}>
              <h3 style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', marginBottom:18 }}>Identity Verification</h3>
              
              <div style={{ marginBottom: 20 }}>
                <Input label="National ID Number *" placeholder="e.g. 12345678" value={nationalIdNum} onChange={(e) => setNationalIdNum(e.target.value)} style={{ marginBottom:16 }} />
              </div>

              <div style={{ display:'grid', gridTemplateColumns:'1fr auto', gap:12, marginBottom:16 }}>
                <div style={{ fontSize:'0.78rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', color:'var(--text-muted)' }}>
                  ID Card Photo
                </div>
                <button type="button" onClick={startCamera}
                  style={{ padding:'10px 16px', borderRadius:10, border:'1px solid var(--cream-dk)', background:'white', color:'var(--earth)', cursor:'pointer', fontWeight:700 }}>
                  Use Camera
                </button>
              </div>
              <div {...idRootProps()} style={{ border:`2px dashed ${idDrag ? 'var(--terracotta)' : 'var(--cream-dk)'}`, borderRadius:12, padding:32, textAlign:'center', cursor:'pointer', background: idDrag ? 'rgba(196,85,42,0.04)' : 'var(--cream)', transition:'all 0.2s' }}>
                <input {...idInputProps()} />
                <Upload size={24} color={idFile || cameraFile ? 'var(--sage)' : 'var(--text-muted)'} style={{ margin:'0 auto 8px' }} />
                <p style={{ fontSize:'0.85rem', color: idFile || cameraFile ? 'var(--sage)' : 'var(--text-muted)', fontWeight: idFile || cameraFile ? 600 : 400 }}>
                  {idFile ? idFile.name : cameraFile ? cameraFile.name : 'Drop your ID scan here, or click to browse'}
                </p>
                <p style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:4 }}>JPG or PNG preferred — max 10MB</p>
              </div>

              {cameraActive && (
                <div style={{ marginTop:20, border:'1px solid var(--cream-dk)', borderRadius:12, overflow:'hidden' }}>
                  <video ref={videoRef} autoPlay playsInline style={{ width:'100%', height:'300px', objectFit:'cover', background:'black' }} />
                  <div style={{ display:'flex', gap:12, padding:12, background:'var(--cream)' }}>
                    <button type="button" onClick={captureFromCamera}
                      style={{ flex:1, padding:'12px', borderRadius:10, border:'1px solid var(--cream-dk)', background:'white', cursor:'pointer', fontWeight:700 }}>
                      Capture Photo
                    </button>
                    <button type="button" onClick={stopCamera}
                      style={{ flex:1, padding:'12px', borderRadius:10, border:'1px solid var(--cream-dk)', background:'white', cursor:'pointer', fontWeight:700 }}>
                      Stop Camera
                    </button>
                  </div>
                </div>
              )}

              {cameraFile && !cameraActive && (
                <div style={{ marginTop:20, padding:14, background:'rgba(92,122,90,0.08)', border:'1px solid rgba(92,122,90,0.16)', borderRadius:12 }}>
                  <strong>Photo captured:</strong> {cameraFile.name}
                </div>
              )}
            </div>

            <canvas ref={canvasRef} style={{ display:'none' }} />

            <Button type="submit" fullWidth size="lg" loading={loading}>
              Submit for Verification
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

// ── NOTIFICATIONS PAGE ────────────────────────────────
export function NotificationsPage() {
  const queryClient = useQueryClient();

  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsAPI.list(),
    select: (res) => res.data.data,
  });

  const markReadMutation = useMutation({
    mutationFn: () => notificationsAPI.markRead(),
    onSuccess: () => queryClient.invalidateQueries(['notifications']),
  });

  const notifications = data?.notifications || [];

  const typeIcon = { message:'', listing:'', agreement:'', viewing:'', payment:'' };

  return (
    <div className="page">
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end' }}>
          <div>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'white' }}>Notifications</h1>
            {data?.unread_count > 0 && <p style={{ color:'rgba(245,236,215,0.65)', marginTop:8 }}>{data.unread_count} unread</p>}
          </div>
          {data?.unread_count > 0 && (
            <button onClick={() => markReadMutation.mutate()}
              style={{ padding:'9px 18px', border:'1.5px solid rgba(255,255,255,0.3)', borderRadius:9, color:'rgba(245,236,215,0.8)', background:'transparent', cursor:'pointer', fontSize:'0.875rem', fontWeight:600 }}>
              Mark all read
            </button>
          )}
        </div>
      </div>

      <div style={{ maxWidth:720, margin:'0 auto', padding:'40px 80px' }}>
        {isLoading ? (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {[1,2,3,4].map(i => <div key={i} style={{ height:80, background:'var(--cream)', borderRadius:12 }} />)}
          </div>
        ) : notifications.length === 0 ? (
          <div className="empty-state"><div className="icon"></div><h3>All quiet</h3><p>No notifications yet</p></div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {notifications.map((n) => (
              <div key={n.id} style={{ display:'flex', gap:14, padding:'16px 18px', background: n.read ? 'white' : 'rgba(196,85,42,0.04)', border:`1.5px solid ${n.read ? 'var(--cream-dk)' : 'rgba(196,85,42,0.18)'}`, borderRadius:12, transition:'all 0.2s' }}>
                <div style={{ width:42, height:42, borderRadius:12, background:'var(--cream)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', flexShrink:0 }}>
                  {typeIcon[n.type] || ''}
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight: n.read ? 600 : 700, color:'var(--earth)', fontSize:'0.9rem', marginBottom:3 }}>{n.title}</div>
                  <div style={{ fontSize:'0.82rem', color:'var(--text-muted)', lineHeight:1.5 }}>{n.body}</div>
                  <div style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:5 }}>
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix:true })}
                  </div>
                </div>
                {!n.read && <div style={{ width:8, height:8, borderRadius:'50%', background:'var(--terracotta)', flexShrink:0, marginTop:6 }} />}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── MY LISTINGS PAGE ──────────────────────────────────
export function MyListingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { isLoggedIn } = useAuth();
  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);
  const { data, isLoading } = useQuery({
    queryKey: ['my-properties'],
    queryFn: () => propertiesAPI.mine(),
    select: (res) => res.data.data.properties,
  });

  const removeMutation = useMutation({
    mutationFn: (id) => propertiesAPI.remove(id),
    onSuccess: () => { queryClient.invalidateQueries(['my-properties']); toast.success('Property deactivated'); },
  });

  const STATUS_STYLE = {
    active:         { bg:'rgba(92,122,90,0.1)',  color:'var(--sage)',           label:'● Active' },
    pending_review: { bg:'rgba(212,168,83,0.15)',color:'#8a6a00',              label:'Pending Review' },
    draft:          { bg:'rgba(122,104,85,0.1)', color:'var(--text-muted)',     label:'Draft' },
    deactivated:    { bg:'rgba(122,104,85,0.1)', color:'var(--text-muted)',     label:'Deactivated' },
    flagged:        { bg:'rgba(196,85,42,0.1)',  color:'var(--terracotta)',     label:'Flagged' },
    rented:         { bg:'rgba(74,127,165,0.12)',color:'var(--sky)',            label:'Rented' },
  };

  return (
    <div className="page">
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end' }}>
          <div>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'white' }}>My Listings</h1>
            <p style={{ color:'rgba(245,236,215,0.65)', marginTop:8 }}>Manage your property listings</p>
          </div>
          <button onClick={() => navigate('/dashboard/add-property')}
            style={{ display:'flex', alignItems:'center', gap:8, padding:'11px 22px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:10, fontWeight:700, cursor:'pointer' }}>
            + Add New Property
          </button>
        </div>
      </div>

      <div style={{ padding:'40px 80px' }}>
        {isLoading ? (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:20 }}>
            {[1,2,3].map(i => <div key={i} style={{ height:220, background:'var(--cream)', borderRadius:16 }} />)}
          </div>
        ) : !data?.length ? (
          <div className="empty-state" style={{ marginTop:60 }}>
            <div className="icon"></div>
            <h3>No listings yet</h3>
            <p>Add your first property to start receiving enquiries from tenants.</p>
            <button onClick={() => navigate('/dashboard/add-property')}
              style={{ marginTop:20, padding:'10px 24px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:9, fontWeight:600, cursor:'pointer' }}>
              + Add First Property
            </button>
          </div>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(320px,1fr))', gap:20 }}>
            {data.map((p) => {
              const sc = STATUS_STYLE[p.status] || STATUS_STYLE.draft;
              return (
                <div key={p.id} style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:16, overflow:'hidden', transition:'all 0.25s' }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow='0 8px 32px rgba(26,18,8,0.1)'; e.currentTarget.style.borderColor='var(--cream-dk)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow='none'; }}>
                  <div style={{ height:140, background:'var(--earth)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'3rem', position:'relative' }}>
                    {p.cover_image_url ? <img src={p.cover_image_url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : ''}
                    <div style={{ position:'absolute', top:10, left:10 }}>
                      <span style={{ fontSize:'0.72rem', fontWeight:700, padding:'3px 10px', borderRadius:20, background:sc.bg, color:sc.color }}>{sc.label}</span>
                    </div>
                    {p.verified && (
                      <div style={{ position:'absolute', top:10, right:10 }}>
                        <span style={{ fontSize:'0.7rem', fontWeight:700, padding:'3px 9px', borderRadius:20, background:'rgba(92,122,90,0.9)', color:'white' }}>Verified</span>
                      </div>
                    )}
                  </div>
                  <div style={{ padding:18 }}>
                    <div style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', fontSize:'0.95rem', marginBottom:4, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.title}</div>
                    <div style={{ fontSize:'0.78rem', color:'var(--text-muted)', marginBottom:10 }}>
                      {p.neighborhood} · KSh {Number(p.rent_amount).toLocaleString()}/mo
                    </div>
                    <div style={{ display:'flex', gap:10, fontSize:'0.75rem', color:'var(--text-muted)', marginBottom:14 }}>
                      <span>{p.view_count} views</span>
                      <span>{p.enquiries || 0} enquiries</span>
                    </div>
                    <div style={{ display:'flex', gap:8 }}>
                      <button onClick={() => navigate(`/property/${p.id}`)}
                        style={{ flex:1, padding:'8px', border:'1.5px solid var(--border)', borderRadius:8, background:'white', color:'var(--text-muted)', cursor:'pointer', fontSize:'0.78rem', fontWeight:600, display:'flex', alignItems:'center', justifyContent:'center', gap:5, transition:'all 0.2s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background='var(--earth)'; e.currentTarget.style.color='white'; e.currentTarget.style.borderColor='var(--earth)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background='white'; e.currentTarget.style.color='var(--text-muted)'; e.currentTarget.style.borderColor='var(--border)'; }}>
                        <Eye size={13} /> View
                      </button>
                      <button onClick={() => navigate(`/dashboard/listings/${p.id}/edit`)}
                        style={{ flex:1, padding:'8px', border:'1.5px solid var(--border)', borderRadius:8, background:'white', color:'var(--text-muted)', cursor:'pointer', fontSize:'0.78rem', fontWeight:600, display:'flex', alignItems:'center', justifyContent:'center', gap:5, transition:'all 0.2s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.color='var(--terracotta)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--border)'; e.currentTarget.style.color='var(--text-muted)'; }}>
                        <Edit3 size={13} /> Edit
                      </button>
                      <button onClick={() => { if (window.confirm('Deactivate this listing?')) removeMutation.mutate(p.id); }}
                        style={{ width:36, height:36, border:'1.5px solid rgba(192,57,43,0.2)', borderRadius:8, background:'rgba(192,57,43,0.04)', color:'#c0392b', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', transition:'all 0.2s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background='rgba(192,57,43,0.1)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background='rgba(192,57,43,0.04)'; }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── SETTINGS PAGE ─────────────────────────────────────
export function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate   = useNavigate();
  const fileRef    = useRef(null);
  const queryClient = useQueryClient();

  const { isLoggedIn } = useAuth();
  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);
  const [form, setForm]       = useState({ full_name:user?.full_name||'', email:user?.email||'', bio:user?.bio||'' });
  const [passForm, setPassForm]= useState({ currentPassword:'', newPassword:'', confirmPassword:'' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass]       = useState(false);

  const setF = (k) => (e) => setForm(p => ({ ...p, [k]:e.target.value }));
  const setP = (k) => (e) => setPassForm(p => ({ ...p, [k]:e.target.value }));

  const avatarMutation = useMutation({
    mutationFn: (file) => { const fd=new FormData(); fd.append('avatar',file); return usersAPI.uploadAvatar(fd); },
    onSuccess: () => { refreshUser(); toast.success('Avatar updated!'); },
    onError: () => toast.error('Upload failed'),
  });

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await usersAPI.updateProfile(form);
      await refreshUser();
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePass = async (e) => {
    e.preventDefault();
    if (passForm.newPassword !== passForm.confirmPassword) { toast.error('Passwords do not match'); return; }
    if (passForm.newPassword.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    setSavingPass(true);
    try {
      await authAPI.changePass({ currentPassword:passForm.currentPassword, newPassword:passForm.newPassword });
      toast.success('Password changed! Please log in again.');
      await logout();
      navigate('/login');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setSavingPass(false);
    }
  };

  const cardStyle = { background:'white', border:'1px solid var(--cream-dk)', borderRadius:16, padding:28, marginBottom:20 };

  return (
    <div className="page">
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'white' }}>Account Settings</h1>
      </div>

      <div style={{ maxWidth:680, margin:'0 auto', padding:'40px 80px' }}>

        {/* Avatar */}
        <div style={cardStyle}>
          <h3 style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', marginBottom:20 }}>Profile Photo</h3>
          <div style={{ display:'flex', alignItems:'center', gap:20 }}>
            <AvatarInitials name={user?.full_name} src={user?.avatar_url} size="xl" />
            <div>
              <button onClick={() => fileRef.current?.click()}
                style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 18px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:9, fontWeight:600, cursor:'pointer', fontSize:'0.875rem', marginBottom:6 }}>
                <Upload size={14} /> Upload Photo
              </button>
              <p style={{ fontSize:'0.75rem', color:'var(--text-muted)' }}>JPG or PNG, max 5MB</p>
              <input ref={fileRef} type="file" accept="image/*" style={{ display:'none' }}
                onChange={(e) => { if (e.target.files[0]) avatarMutation.mutate(e.target.files[0]); }} />
            </div>
          </div>
        </div>

        {/* Profile info */}
        <div style={cardStyle}>
          <h3 style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', marginBottom:20 }}>Personal Information</h3>
          <form onSubmit={handleSaveProfile}>
            <Input label="Full Name" value={form.full_name} onChange={setF('full_name')} style={{ marginBottom:14 }} />
            <Input label="Email Address" type="email" value={form.email} onChange={setF('email')} hint="For notifications and agreement updates" style={{ marginBottom:14 }} />
            <Textarea label="Bio (optional)" rows={3} value={form.bio} onChange={setF('bio')} placeholder="Tell tenants / landlords a little about yourself…" style={{ marginBottom:20 }} />
            <Button type="submit" loading={savingProfile}>Save Changes</Button>
          </form>
        </div>

        {/* Change password */}
        <div style={cardStyle}>
          <h3 style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', marginBottom:20 }}>Change Password</h3>
          <form onSubmit={handleSavePass}>
            <Input label="Current Password" type="password" value={passForm.currentPassword} onChange={setP('currentPassword')} style={{ marginBottom:14 }} />
            <Input label="New Password" type="password" value={passForm.newPassword} onChange={setP('newPassword')} hint="Min. 8 characters" style={{ marginBottom:14 }} />
            <Input label="Confirm New Password" type="password" value={passForm.confirmPassword} onChange={setP('confirmPassword')} style={{ marginBottom:20 }} />
            <Button type="submit" loading={savingPass}>Update Password</Button>
          </form>
        </div>

        {/* Danger zone */}
        <div style={{ ...cardStyle, borderColor:'rgba(192,57,43,0.2)' }}>
          <h3 style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'#c0392b', marginBottom:12 }}>Danger Zone</h3>
          <p style={{ fontSize:'0.875rem', color:'var(--text-muted)', marginBottom:16 }}>
            Logging out will end your current session. Deleting your account is permanent.
          </p>
          <div style={{ display:'flex', gap:10 }}>
            <Button variant="ghost" onClick={logout}>Log Out</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
