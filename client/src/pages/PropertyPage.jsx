import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MapPin, Bed, Bath, Maximize2, Heart, Share2, Flag, Star, ChevronLeft, ChevronRight, MessageCircle, Calendar } from 'lucide-react';
import { propertiesAPI, messagesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button, Modal, Textarea, Input, AvatarInitials, VerifiedBadge } from '../components/ui';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';

const TYPE_LABEL = { bedsitter:'Bedsitter', studio:'Studio', '1_bedroom':'1 Bed', '2_bedroom':'2 Beds', '3_bedroom':'3 Beds', '4_bedroom_plus':'4+ Beds', townhouse:'Townhouse', bungalow:'Bungalow' };

export default function PropertyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);

  const [saved,       setSaved]       = useState(false);
  const [imgIdx,      setImgIdx]      = useState(0);
  const [msgModal,    setMsgModal]    = useState(false);
  const [viewModal,   setViewModal]   = useState(false);
  const [flagModal,   setFlagModal]   = useState(false);
  const [msgText,     setMsgText]     = useState('');
  const [viewDate,    setViewDate]    = useState('');
  const [viewTime,    setViewTime]    = useState('');
  const [flagReason,  setFlagReason]  = useState('');
  const [flagDesc,    setFlagDesc]    = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['property', id],
    queryFn: () => propertiesAPI.get(id),
    select: (res) => res.data.data.property,
    onSuccess: (p) => setSaved(p.is_saved || false),
  });

  const saveMutation = useMutation({
    mutationFn: () => propertiesAPI.toggleSave(id),
    onSuccess: ({ data }) => {
      setSaved(data.saved);
      toast.success(data.saved ? 'Saved ❤️' : 'Removed from saved');
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: () => messagesAPI.start({ property_id: id, initial_message: msgText }),
    onSuccess: ({ data }) => {
      setMsgModal(false);
      toast.success('Message sent! Redirecting to your conversation…');
      setTimeout(() => navigate(`/messages/${data.data.conversation_id}`), 800);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to send'),
  });

  const viewingMutation = useMutation({
    mutationFn: () => messagesAPI.requestViewing({ property_id: id, preferred_date: viewDate, preferred_time: viewTime }),
    onSuccess: () => { setViewModal(false); toast.success('Viewing requested! Landlord will confirm shortly.'); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  const flagMutation = useMutation({
    mutationFn: () => propertiesAPI.flag(id, { reason: flagReason, description: flagDesc }),
    onSuccess: () => { setFlagModal(false); toast.success('Reported. Thank you for keeping Nyumba safe.'); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  if (isLoading) return (
    <div className="page" style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'80vh' }}>
      <div style={{ textAlign:'center' }}>
        <div className="spinner" style={{ width:40, height:40, borderWidth:3, color:'var(--terracotta)', margin:'0 auto 16px' }} />
        <p style={{ color:'var(--text-muted)' }}>Loading property…</p>
      </div>
    </div>
  );

  if (!data) return (
    <div className="page empty-state" style={{ paddingTop:120 }}>
      <div className="icon"></div>
      <h3>Property not found</h3>
      <p>This listing may have been removed.</p>
      <Link to="/browse" style={{ marginTop:20, display:'inline-block', padding:'10px 24px', background:'var(--terracotta)', color:'white', borderRadius:9, fontWeight:600 }}>Browse All Homes</Link>
    </div>
  );

  const p = data;
  const images = Array.isArray(p.images) ? p.images : (JSON.parse(p.images || '[]'));
  const amenities = Array.isArray(p.amenities) ? p.amenities : (JSON.parse(p.amenities || '[]'));
  const isOwner = user?.id === p.landlord_id;
  const isVideoUrl = (url) => /\.(mp4|mov|webm|m4v|ogg|avi)(\?.*)?$/i.test(url);
  const renderMedia = (src) => (
    isVideoUrl(src)
      ? <video controls muted playsInline style={{ width:'100%', height:'100%', objectFit:'cover' }}>
          <source src={src} />
          Your browser does not support this media.
        </video>
      : <img src={src} alt={p.title} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
  );

  return (
    <div className="page">
      {/* Back */}
      <div style={{ background:'var(--earth)', padding:'20px 80px' }}>
        <button onClick={() => navigate(-1)} style={{ display:'flex', alignItems:'center', gap:8, color:'rgba(245,236,215,0.7)', background:'none', border:'none', cursor:'pointer', fontSize:'0.875rem', fontWeight:500 }}>
          <ChevronLeft size={16} /> Back to listings
        </button>
      </div>

      <div style={{ maxWidth:1200, margin:'0 auto', padding:'48px 80px' }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 380px', gap:40, alignItems:'start' }}>

          {/* LEFT COLUMN */}
          <div>
            {/* Image gallery */}
            <div style={{ borderRadius:20, overflow:'hidden', marginBottom:32, position:'relative', background:'var(--earth)', aspectRatio:'16/9' }}>
              {images.length > 0 ? (
                <>
                  {renderMedia(images[imgIdx])}
                  {images.length > 1 && (
                    <>
                      <button onClick={() => setImgIdx(i => (i-1+images.length)%images.length)}
                        style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', width:40, height:40, borderRadius:'50%', background:'rgba(255,255,255,0.9)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                        <ChevronLeft size={18} />
                      </button>
                      <button onClick={() => setImgIdx(i => (i+1)%images.length)}
                        style={{ position:'absolute', right:14, top:'50%', transform:'translateY(-50%)', width:40, height:40, borderRadius:'50%', background:'rgba(255,255,255,0.9)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                        <ChevronRight size={18} />
                      </button>
                      <div style={{ position:'absolute', bottom:14, left:'50%', transform:'translateX(-50%)', display:'flex', gap:6 }}>
                        {images.map((_,i) => (
                          <button key={i} onClick={() => setImgIdx(i)}
                            style={{ width: i===imgIdx ? 20 : 8, height:8, borderRadius:4, background: i===imgIdx ? 'white' : 'rgba(255,255,255,0.5)', border:'none', cursor:'pointer', transition:'all 0.2s' }} />
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div style={{ width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'5rem' }}></div>
              )}
              {/* Status badges */}
              <div style={{ position:'absolute', top:14, left:14, display:'flex', gap:8 }}>
                {p.verified && <VerifiedBadge />}
                {p.status === 'rented' && <span className="badge badge-rented">Rented</span>}
              </div>
              {/* Action buttons */}
              <div style={{ position:'absolute', top:14, right:14, display:'flex', gap:8 }}>
                <button onClick={() => { navigator.clipboard.writeText(window.location.href); toast.success('Link copied!'); }}
                  style={{ width:38, height:38, borderRadius:9, background:'rgba(255,255,255,0.9)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <Share2 size={16} />
                </button>
                {isLoggedIn && !isOwner && (
                  <button onClick={() => saveMutation.mutate()}
                    style={{ width:38, height:38, borderRadius:9, background:'rgba(255,255,255,0.9)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <Heart size={16} fill={saved ? '#C4552A' : 'none'} color={saved ? '#C4552A' : '#333'} />
                  </button>
                )}
              </div>
            </div>

            {/* Title + location */}
            <div style={{ marginBottom:24 }}>
              <div style={{ display:'flex', alignItems:'center', gap:6, fontSize:'0.8rem', color:'var(--text-muted)', marginBottom:8, fontWeight:600, letterSpacing:'0.06em', textTransform:'uppercase' }}>
                <MapPin size={13} /> {p.neighborhood}, {p.city || 'Nairobi'}
              </div>
              <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'var(--earth)', lineHeight:1.15, marginBottom:12 }}>{p.title}</h1>
              <div style={{ display:'flex', alignItems:'center', gap:20, flexWrap:'wrap' }}>
                <span style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.8rem', fontWeight:700, color:'var(--terracotta)' }}>
                  KSh {Number(p.rent_amount).toLocaleString()}
                  <span style={{ fontSize:'1rem', fontWeight:400, color:'var(--text-muted)' }}>/mo</span>
                </span>
                {p.deposit_amount && (
                  <span style={{ fontSize:'0.875rem', color:'var(--text-muted)' }}>
                    Deposit: KSh {Number(p.deposit_amount).toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            {/* Specs row */}
            <div style={{ display:'flex', gap:0, background:'var(--cream)', borderRadius:13, overflow:'hidden', marginBottom:32, border:'1px solid var(--cream-dk)' }}>
              {[
                { icon:<Bed size={18}/>,      label:'Bedrooms',   value: p.bedrooms === 0 ? 'Open Plan' : p.bedrooms },
                { icon:<Bath size={18}/>,     label:'Bathrooms',  value: p.bathrooms },
                { icon:<Maximize2 size={18}/>,label:'Size',       value: p.size_sqm ? `${p.size_sqm}m²` : 'N/A' },
                { icon:'',                  label:'Type',       value: TYPE_LABEL[p.property_type] || p.property_type },
              ].map((spec, i) => (
                <div key={spec.label} style={{ flex:1, padding:'18px 16px', textAlign:'center', borderRight: i < 3 ? '1px solid var(--cream-dk)' : 'none' }}>
                  <div style={{ display:'flex', justifyContent:'center', color:'var(--terracotta)', marginBottom:6, fontSize:'1.1rem' }}>{spec.icon}</div>
                  <div style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', fontSize:'1.1rem' }}>{spec.value}</div>
                  <div style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:2, textTransform:'uppercase', letterSpacing:'0.06em' }}>{spec.label}</div>
                </div>
              ))}
            </div>

            {/* Description */}
            {p.description && (
              <div style={{ marginBottom:32 }}>
                <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)', marginBottom:12 }}>About this property</h3>
                <p style={{ lineHeight:1.8, color:'var(--text-muted)', fontSize:'0.95rem' }}>{p.description}</p>
              </div>
            )}

            {/* Amenities */}
            {amenities.length > 0 && (
              <div style={{ marginBottom:32 }}>
                <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)', marginBottom:16 }}>Amenities & Features</h3>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(160px,1fr))', gap:10 }}>
                  {amenities.map((a, i) => (
                    <div key={i} style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 14px', background:'var(--cream)', borderRadius:9, fontSize:'0.85rem', color:'var(--text)', border:'1px solid var(--cream-dk)' }}>
                      <span style={{ color:'var(--sage)', fontWeight:700 }}></span> {a}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Additional details */}
            <div style={{ marginBottom:32, padding:24, background:'var(--cream)', borderRadius:14, border:'1px solid var(--cream-dk)' }}>
              <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.1rem', fontWeight:700, color:'var(--earth)', marginBottom:16 }}>Property Details</h3>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                {[
                  ['Address',       p.address],
                  ['Available From',p.available_from ? new Date(p.available_from).toLocaleDateString('en-KE',{day:'numeric',month:'long',year:'numeric'}) : 'Immediately'],
                  ['Min Stay',      `${p.min_stay_months || 6} months`],
                  ['Electricity',   p.electricity_type === 'prepaid' ? 'Prepaid (Token)' : 'Postpaid'],
                  ['Water',         p.water_included ? 'Included in rent' : 'Separate bill'],
                  ['Furnished',     p.furnished ? 'Yes' : 'Unfurnished'],
                  ...(p.floor_number ? [['Floor', `${p.floor_number}${p.total_floors ? ` of ${p.total_floors}` : ''}`]] : []),
                ].map(([k,v]) => (
                  <div key={k}>
                    <div style={{ fontSize:'0.72rem', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.06em', color:'var(--text-muted)', marginBottom:3 }}>{k}</div>
                    <div style={{ fontSize:'0.9rem', color:'var(--earth)', fontWeight:500 }}>{v || 'N/A'}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Landlord info */}
            <div style={{ marginBottom:32, padding:24, border:'1.5px solid var(--cream-dk)', borderRadius:14, background:'white' }}>
              <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.1rem', fontWeight:700, color:'var(--earth)', marginBottom:18 }}>Listed by</h3>
              <div style={{ display:'flex', gap:16, alignItems:'center' }}>
                <AvatarInitials name={p.landlord_name} src={p.landlord_avatar} size="lg" />
                <div style={{ flex:1 }}>
                  <div style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', fontSize:'1.1rem' }}>{p.landlord_name}</div>
                  <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginTop:3, display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                    {p.landlord_rating > 0 && (
                      <span style={{ display:'flex', alignItems:'center', gap:3 }}><Star size={12} fill="#D4A853" color="#D4A853" /> {p.landlord_rating} ({p.total_reviews} reviews)</span>
                    )}
                    <span>Member since {p.landlord_since ? new Date(p.landlord_since).getFullYear() : 'N/A'}</span>
                  </div>
                </div>
                {p.response_rate > 0 && (
                  <div style={{ textAlign:'center' }}>
                    <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)' }}>{p.response_rate}%</div>
                    <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>Response rate</div>
                  </div>
                )}
              </div>
            </div>

            {/* Reviews */}
            {p.reviews?.length > 0 && (
              <div style={{ marginBottom:32 }}>
                <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)', marginBottom:16 }}>Reviews</h3>
                {p.reviews.map((r, i) => (
                  <div key={i} style={{ padding:20, border:'1px solid var(--cream-dk)', borderRadius:12, marginBottom:12, background:'white' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:10 }}>
                      <AvatarInitials name={r.full_name} src={r.avatar_url} size="sm" />
                      <div>
                        <div style={{ fontWeight:600, color:'var(--earth)', fontSize:'0.9rem' }}>{r.full_name}</div>
                        <div style={{ display:'flex', gap:2, marginTop:2 }}>{'⭐'.repeat(r.rating)}</div>
                      </div>
                      <span style={{ marginLeft:'auto', fontSize:'0.75rem', color:'var(--text-muted)' }}>
                        {formatDistanceToNow(new Date(r.created_at), { addSuffix:true })}
                      </span>
                    </div>
                    {r.comment && <p style={{ fontSize:'0.875rem', lineHeight:1.6, color:'var(--text-muted)' }}>{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}

            {/* Flag */}
            {isLoggedIn && !isOwner && (
              <button onClick={() => setFlagModal(true)}
                style={{ display:'flex', alignItems:'center', gap:8, fontSize:'0.8rem', color:'var(--text-muted)', background:'none', border:'none', cursor:'pointer', padding:'8px 0', transition:'color 0.2s' }}
                onMouseEnter={(e) => e.currentTarget.style.color='#c0392b'}
                onMouseLeave={(e) => e.currentTarget.style.color='var(--text-muted)'}>
                <Flag size={14} /> Report this listing
              </button>
            )}
          </div>

          {/* RIGHT COLUMN — Sticky CTA */}
          <div style={{ position:'sticky', top:90 }}>
            <div style={{ background:'white', border:'1.5px solid var(--cream-dk)', borderRadius:20, padding:28, boxShadow:'0 4px 32px rgba(26,18,8,0.08)', marginBottom:16 }}>
              <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.6rem', fontWeight:700, color:'var(--terracotta)', marginBottom:4 }}>
                KSh {Number(p.rent_amount).toLocaleString()}
                <span style={{ fontSize:'0.9rem', fontWeight:400, color:'var(--text-muted)' }}>/month</span>
              </div>
              {p.deposit_amount && (
                <div style={{ fontSize:'0.85rem', color:'var(--text-muted)', marginBottom:20 }}>+ KSh {Number(p.deposit_amount).toLocaleString()} deposit</div>
              )}

              {p.status === 'active' ? (
                <>
                  {isOwner ? (
                    <Link to={`/dashboard/listings/${p.id}/edit`}
                      style={{ display:'block', width:'100%', padding:'13px', background:'var(--earth)', color:'white', borderRadius:11, textAlign:'center', fontWeight:700, marginBottom:12 }}>
                      Edit Your Listing
                    </Link>
                  ) : isLoggedIn ? (
                    <>
                      <button onClick={() => setMsgModal(true)}
                        style={{ width:'100%', padding:'13px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:11, fontWeight:700, fontSize:'0.95rem', cursor:'pointer', marginBottom:10, display:'flex', alignItems:'center', justifyContent:'center', gap:8, transition:'background 0.2s' }}
                        onMouseEnter={(e) => e.currentTarget.style.background='var(--terracotta-lt)'}
                        onMouseLeave={(e) => e.currentTarget.style.background='var(--terracotta)'}>
                        <MessageCircle size={16} /> Send Message
                      </button>
                      <button onClick={() => setViewModal(true)}
                        style={{ width:'100%', padding:'13px', background:'transparent', color:'var(--earth)', border:'1.5px solid var(--earth)', borderRadius:11, fontWeight:600, fontSize:'0.95rem', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8, transition:'all 0.2s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background='var(--earth)'; e.currentTarget.style.color='white'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background='transparent'; e.currentTarget.style.color='var(--earth)'; }}>
                        <Calendar size={16} /> Request Viewing
                      </button>
                    </>
                  ) : (
                    <Link to="/login" style={{ display:'block', width:'100%', padding:'13px', background:'var(--terracotta)', color:'white', borderRadius:11, textAlign:'center', fontWeight:700, fontSize:'0.95rem' }}>
                      Log In to Enquire
                    </Link>
                  )}
                </>
              ) : (
                <div style={{ padding:'12px 16px', background:'rgba(74,127,165,0.1)', borderRadius:10, color:'var(--sky)', fontWeight:600, textAlign:'center', fontSize:'0.9rem' }}>
                  This property has been rented
                </div>
              )}

              <div style={{ marginTop:20, padding:'14px 16px', background:'rgba(92,122,90,0.07)', borderRadius:10, fontSize:'0.8rem', color:'var(--sage)', display:'flex', gap:10, alignItems:'flex-start' }}>
                <span style={{ fontSize:'1.1rem', flexShrink:0 }}></span>
                Your phone number is hidden until you both agree to share it. All conversations are logged for your protection.
              </div>
            </div>

            {/* Quick stats */}
            <div style={{ background:'var(--cream)', border:'1px solid var(--cream-dk)', borderRadius:14, padding:20 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                {[[ '',p.view_count,'Views'],[ '',p.enquiry_count,'Enquiries'],[ '',p.save_count,'Saves'],[ '',p.created_at ? formatDistanceToNow(new Date(p.created_at),{addSuffix:true}) : 'N/A','Listed']].map(([icon,val,label]) => (
                  <div key={label} style={{ textAlign:'center', padding:'10px 8px', background:'white', borderRadius:9, border:'1px solid var(--cream-dk)' }}>
                    <div style={{ fontSize:'1.2rem', marginBottom:4 }}>{icon}</div>
                    <div style={{ fontWeight:700, color:'var(--earth)', fontSize:'0.95rem' }}>{val}</div>
                    <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>{label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── MESSAGE MODAL ── */}
      <Modal open={msgModal} onClose={() => setMsgModal(false)} title="Send Message" subtitle={p.neighborhood}>
        <div style={{ padding:'16px', background:'var(--cream)', borderRadius:12, marginBottom:20, display:'flex', gap:12, alignItems:'center' }}>
          <span style={{ fontSize:'2rem' }}></span>
          <div>
            <div style={{ fontWeight:700, color:'var(--earth)', fontFamily:"'Playfair Display',serif" }}>{p.title}</div>
            <div style={{ fontSize:'0.8rem', color:'var(--text-muted)' }}>KSh {Number(p.rent_amount).toLocaleString()}/mo · Verified</div>
          </div>
        </div>
        <Textarea label="Your Message" rows={5} placeholder={`Hi, I'm interested in this property. Is it still available? I'd like to arrange a viewing…`}
          value={msgText} onChange={(e) => setMsgText(e.target.value)} style={{ marginBottom:20 }} />
        <Button fullWidth loading={sendMessageMutation.isPending} onClick={() => msgText.trim() && sendMessageMutation.mutate()}>
          Send Message Securely
        </Button>
      </Modal>

      {/* ── VIEWING MODAL ── */}
      <Modal open={viewModal} onClose={() => setViewModal(false)} title="Request Viewing" subtitle="Schedule a Visit">
        <p style={{ color:'var(--text-muted)', marginBottom:20, lineHeight:1.6 }}>Pick a date and time that works for you. The landlord will confirm or suggest an alternative.</p>
        <Input label="Preferred Date" type="date" value={viewDate} onChange={(e) => setViewDate(e.target.value)} min={new Date().toISOString().split('T')[0]} style={{ marginBottom:14 }} />
        <Input label="Preferred Time (optional)" type="time" value={viewTime} onChange={(e) => setViewTime(e.target.value)} style={{ marginBottom:24 }} />
        <Button fullWidth loading={viewingMutation.isPending} onClick={() => viewDate && viewingMutation.mutate()}>
          Request Viewing
        </Button>
      </Modal>

      {/* ── FLAG MODAL ── */}
      <Modal open={flagModal} onClose={() => setFlagModal(false)} title="Report Listing" subtitle="Help Keep Nyumba Safe">
        <p style={{ color:'var(--text-muted)', marginBottom:20, lineHeight:1.6 }}>If this listing looks suspicious or fraudulent, report it. Three reports automatically hides it pending admin review.</p>
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:'0.78rem', fontWeight:700, letterSpacing:'0.06em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:10 }}>Reason</div>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
            {['Fake listing','Wrong price','Wrong location','Scam attempt','Already rented','Other'].map(r => (
              <button key={r} onClick={() => setFlagReason(r)}
                style={{ padding:'7px 14px', borderRadius:20, fontSize:'0.82rem', cursor:'pointer', border:'1.5px solid', transition:'all 0.2s',
                  background: flagReason===r ? 'var(--terracotta)' : 'transparent',
                  borderColor: flagReason===r ? 'var(--terracotta)' : 'var(--border)',
                  color: flagReason===r ? 'white' : 'var(--text-muted)',
                }}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <Textarea label="Additional Details (optional)" rows={3} placeholder="Describe why this listing seems suspicious…"
          value={flagDesc} onChange={(e) => setFlagDesc(e.target.value)} style={{ marginBottom:20 }} />
        <Button variant="danger" fullWidth loading={flagMutation.isPending} onClick={() => flagReason && flagMutation.mutate()}>
          Submit Report
        </Button>
      </Modal>
    </div>
  );
}
