import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { propertiesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import SearchBar from '../components/property/SearchBar';
import PropertyCard from '../components/property/PropertyCard';

// ── Neighbourhood data ────────────────────────────────
const HOODS = [
  { name:'All Areas',    icon:'', slug:'' },
  { name:'Westlands',    icon:'', slug:'Westlands' },
  { name:'Kilimani',     icon:'', slug:'Kilimani' },
  { name:'Roysambu',     icon:'', slug:'Roysambu' },
  { name:'Kasarani',     icon:'', slug:'Kasarani' },
  { name:"Lang'ata",     icon:'', slug:'Langata' },
  { name:'Embakasi',     icon:'', slug:'Embakasi' },
  { name:'Ngong Road',   icon:'', slug:'Ngong Road' },
  { name:'Thika Road',   icon:'', slug:'Thika Road' },
  { name:'Karen',        icon:'', slug:'Karen' },
];

// ── Scroll-reveal hook ───────────────────────────────
function useFadeIn() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } }, { threshold:0.12 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, visible];
}

function FadeIn({ children, delay = 0 }) {
  const [ref, visible] = useFadeIn();
  return (
    <div ref={ref} style={{ opacity: visible ? 1 : 0, transform: visible ? 'none' : 'translateY(28px)', transition: `opacity 0.65s ease ${delay}ms, transform 0.65s ease ${delay}ms` }}>
      {children}
    </div>
  );
}

export default function HomePage() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [activeHood, setActiveHood] = useState('');
  const [pinAnim,    setPinAnim]    = useState(false);

  const handleAction = (to) => {
    if (!isLoggedIn) {
      toast.error('Please sign in to access Nyumba');
      navigate('/login');
    } else {
      navigate(to);
    }
  };

  useEffect(() => { setTimeout(() => setPinAnim(true), 800); }, []);

  const { data: listingsData, isLoading } = useQuery({
    queryKey: ['properties', 'home', activeHood],
    queryFn: () => propertiesAPI.list({ status:'active', limit:6, ...(activeHood ? { neighborhood:activeHood } : {}) }),
    select: (res) => res.data.data.properties,
    staleTime: 60_000,
  });

  const properties = listingsData || [];

  return (
    <div>
      {/* ── HERO ───────────────────────────────────── */}
      <section style={{ minHeight:'100vh', display:'grid', gridTemplateColumns:'1fr 1fr', paddingTop:72, overflow:'hidden' }}>

        {/* Left */}
        <div style={{ display:'flex', flexDirection:'column', justifyContent:'center', padding:'80px 60px 80px 80px', position:'relative' }}>
          <div style={{ position:'absolute', top:'-100px', left:'-200px', width:600, height:600, background:'radial-gradient(circle, rgba(212,168,83,0.12) 0%, transparent 70%)', pointerEvents:'none' }} />

          <div className="eyebrow" style={{ animation:'fadeUp 0.6s ease 0.1s both' }}>
            Kenya's Most Trusted Rental Platform
          </div>

          <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'clamp(2.8rem,5vw,4.2rem)', fontWeight:900, lineHeight:1.08, letterSpacing:'-0.03em', color:'var(--earth)', marginBottom:24, animation:'fadeUp 0.7s ease 0.2s both' }}>
            Find Your Next<br />
            <em style={{ fontStyle:'italic', color:'var(--terracotta)' }}>Home</em> Without<br />
            the Middleman
          </h1>

          <p style={{ fontSize:'1.05rem', lineHeight:1.7, color:'var(--text-muted)', maxWidth:420, marginBottom:40, animation:'fadeUp 0.7s ease 0.3s both' }}>
            Connect directly with verified landlords across Nairobi. No agents, no scams — just real homes, real people, and real peace of mind.
          </p>

          <div style={{ display:'flex', gap:14, flexWrap:'wrap', marginBottom:56, animation:'fadeUp 0.7s ease 0.4s both' }}>
            <button onClick={() => handleAction('/browse')} style={{ display:'flex', alignItems:'center', gap:8, padding:'15px 32px', background:'var(--terracotta)', border:'none', color:'white', borderRadius:12, fontSize:'1rem', fontWeight:700, transition:'all 0.2s', cursor:'pointer' }}
              onMouseEnter={(e) => { e.currentTarget.style.background='var(--terracotta-lt)'; e.currentTarget.style.transform='translateY(-2px)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background='var(--terracotta)'; e.currentTarget.style.transform='none'; }}>
              Explore Homes
            </button>
            <Link to={isLoggedIn ? "/dashboard" : "/register?role=landlord"} style={{ display:'flex', alignItems:'center', gap:8, padding:'15px 32px', background:'transparent', color:'var(--text-muted)', border:'1.5px solid var(--border)', borderRadius:12, fontSize:'1rem', fontWeight:600, transition:'all 0.2s', textDecoration:'none' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.color='var(--terracotta)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--border)'; e.currentTarget.style.color='var(--text-muted)'; }}>
              List Your Property
            </Link>
          </div>

          {/* Stats */}
          <div style={{ display:'flex', gap:40, paddingTop:40, borderTop:'1px solid var(--border)', animation:'fadeUp 0.7s ease 0.5s both' }}>
            {[['2,400+','Verified Listings'],['98%','Fraud-Free Rate'],['14','Nairobi Areas']].map(([n,l]) => (
              <div key={l}>
                <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:700, color:'var(--earth)', lineHeight:1 }}>{n}</div>
                <div style={{ fontSize:'0.78rem', color:'var(--text-muted)', fontWeight:500, letterSpacing:'0.04em', marginTop:4 }}>{l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right — map illustration */}
        <div style={{ position:'relative', background:'var(--earth)', overflow:'hidden' }}>
          <div style={{ position:'absolute', inset:0, background:'linear-gradient(135deg,rgba(196,85,42,0.25) 0%,transparent 50%),linear-gradient(to bottom,transparent 60%,rgba(26,18,8,0.75) 100%)' }} />
          <div style={{ position:'absolute', inset:0, background:'#1e2d1e', backgroundImage:'linear-gradient(rgba(92,122,90,0.08) 1px,transparent 1px),linear-gradient(90deg,rgba(92,122,90,0.08) 1px,transparent 1px)', backgroundSize:'40px 40px' }} />

          {/* Map pins */}
          {pinAnim && [
            { top:'28%', left:'18%', label:'Westlands — KSh 28K',  delay:0 },
            { top:'44%', left:'52%', label:'Kilimani — KSh 45K',   delay:300 },
            { top:'20%', left:'62%', label:'Roysambu — KSh 18K',   delay:600 },
          ].map((pin) => (
            <div key={pin.label} style={{
              position:'absolute', top:pin.top, left:pin.left, zIndex:3,
              background:'var(--terracotta)', color:'white', fontSize:'0.7rem', fontWeight:700,
              padding:'7px 12px', borderRadius:20, boxShadow:'0 4px 16px rgba(196,85,42,0.5)', whiteSpace:'nowrap',
              animation:`fadeUp 0.6s ease ${pin.delay}ms both`,
            }}>
              {pin.label}
              <span style={{ position:'absolute', bottom:-7, left:'50%', transform:'translateX(-50%)', borderLeft:'7px solid transparent', borderRight:'7px solid transparent', borderTop:'7px solid var(--terracotta)' }} />
            </div>
          ))}

          {/* Floating property cards */}
          <div style={{ position:'absolute', bottom:0, left:0, right:0, zIndex:4, padding:32, display:'flex', flexDirection:'column', gap:12 }}>
            {[
              { emoji:'', location:'Westlands, Nairobi', name:'Modern 2-Bedroom Flat', price:'KSh 32,000', delay:'0.6s' },
              { emoji:'', location:'Kasarani, Nairobi',  name:'Cozy Bedsitter',         price:'KSh 9,500',  delay:'0.85s' },
              { emoji:'', location:'Kilimani, Nairobi',  name:'Executive 1-Bedroom',    price:'KSh 48,000', delay:'1.1s' },
            ].map((card) => (
              <div key={card.name} style={{
                background:'rgba(253,250,245,0.96)', backdropFilter:'blur(12px)',
                borderRadius:14, overflow:'hidden', display:'flex',
                boxShadow:'0 8px 32px rgba(0,0,0,0.3)',
                animation:`slideInRight 0.7s cubic-bezier(0.22,1,0.36,1) ${card.delay} both`,
              }}>
                <div style={{ width:90, flexShrink:0, background:'var(--cream)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'2rem' }}>
                </div>
                <div style={{ padding:'12px 16px', flex:1 }}>
                  <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', fontWeight:600, letterSpacing:'0.06em', textTransform:'uppercase', marginBottom:3 }}>{card.location}</div>
                  <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'0.95rem', fontWeight:700, color:'var(--earth)', marginBottom:6 }}>{card.name}</div>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                    <span style={{ fontSize:'0.85rem', fontWeight:700, color:'var(--terracotta)' }}>{card.price} /mo</span>
                    <span style={{ fontSize:'0.68rem', fontWeight:700, background:'rgba(92,122,90,0.12)', color:'var(--sage)', padding:'3px 8px', borderRadius:20 }}>Verified</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SEARCH ──────────────────────────────────── */}
      <section style={{ padding:'72px 80px 0' }}>
        <div style={{ fontSize:'0.78rem', fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:14 }}>
          Search Available Homes
        </div>
        <SearchBar />
      </section>

      {/* ── NEIGHBORHOODS ───────────────────────────── */}
      <section style={{ padding:'48px 80px 80px' }}>
        <div style={{ fontSize:'0.78rem', fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:18 }}>
          Browse by Area
        </div>
        <div style={{ display:'flex', gap:12, overflowX:'auto', paddingBottom:4, scrollbarWidth:'none' }}>
          {HOODS.map((hood) => (
            <button
              key={hood.slug}
              onClick={() => setActiveHood(hood.slug)}
              style={{
                flexShrink:0, display:'flex', flexDirection:'column', alignItems:'center', gap:8,
                padding:'18px 22px', borderRadius:16, cursor:'pointer', minWidth:110, textAlign:'center',
                border:'1.5px solid', transition:'all 0.25s',
                background: activeHood === hood.slug ? 'var(--earth)' : 'white',
                borderColor: activeHood === hood.slug ? 'var(--earth)' : 'var(--border)',
                transform: activeHood === hood.slug ? 'translateY(-3px)' : 'none',
              }}
            >
              <span style={{ fontSize:'1.8rem' }}>{hood.icon}</span>
              <span style={{ fontSize:'0.8rem', fontWeight:600, color: activeHood === hood.slug ? 'white' : 'var(--text-muted)', letterSpacing:'0.02em' }}>
                {hood.name}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ── LISTINGS ────────────────────────────────── */}
      <section style={{ padding:'0 80px 100px', background:'var(--cream)' }}>
        <div style={{ paddingTop:80, display:'flex', alignItems:'flex-end', justifyContent:'space-between', marginBottom:48 }}>
          <FadeIn>
            <div>
              <div className="eyebrow">Fresh Listings</div>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'clamp(2rem,3vw,2.6rem)', fontWeight:900, color:'var(--earth)' }}>
                Verified Homes<br />Available Now
              </h2>
            </div>
          </FadeIn>
          <Link to="/browse" style={{ padding:'10px 22px', border:'1.5px solid var(--border)', borderRadius:9, fontSize:'0.875rem', fontWeight:600, color:'var(--text-muted)', transition:'all 0.2s' }}
            onMouseEnter={(e) => { e.target.style.borderColor='var(--terracotta)'; e.target.style.color='var(--terracotta)'; }}
            onMouseLeave={(e) => { e.target.style.borderColor='var(--border)'; e.target.style.color='var(--text-muted)'; }}>
            View All →
          </Link>
        </div>

        {isLoading ? (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:24 }}>
            {[1,2,3,4,5,6].map((i) => (
              <div key={i} style={{ background:'white', borderRadius:18, overflow:'hidden' }}>
                <div style={{ height:200, background:'var(--cream-dk)', animation:'shimmer 1.5s infinite' }} />
                <div style={{ padding:20 }}>
                  <div style={{ height:14, background:'var(--cream-dk)', borderRadius:7, marginBottom:10 }} />
                  <div style={{ height:20, background:'var(--cream-dk)', borderRadius:7, marginBottom:10, width:'70%' }} />
                  <div style={{ height:14, background:'var(--cream-dk)', borderRadius:7, width:'50%' }} />
                </div>
              </div>
            ))}
          </div>
        ) : properties.length > 0 ? (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:24 }}>
            {properties.map((p) => <PropertyCard key={p.id} property={p} />)}
          </div>
        ) : (
          <div className="empty-state">
            <div className="icon"></div>
            <h3>No listings found</h3>
            <p>Try adjusting your search or browse all areas.</p>
            <button onClick={() => setActiveHood('')} style={{ marginTop:16, padding:'10px 24px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:9, fontWeight:600, cursor:'pointer' }}>
              Show All Listings
            </button>
          </div>
        )}

        <div style={{ textAlign:'center', marginTop:48 }}>
          <Link to="/browse" style={{ padding:'15px 40px', border:'1.5px solid var(--border)', borderRadius:12, fontSize:'1rem', fontWeight:600, color:'var(--text-muted)', transition:'all 0.2s', display:'inline-block' }}
            onMouseEnter={(e) => { e.target.style.borderColor='var(--terracotta)'; e.target.style.color='var(--terracotta)'; }}
            onMouseLeave={(e) => { e.target.style.borderColor='var(--border)'; e.target.style.color='var(--text-muted)'; }}>
            View All 2,400+ Listings →
          </Link>
        </div>
      </section>

      {/* ── HOW IT WORKS ────────────────────────────── */}
      <section style={{ padding:'100px 80px' }}>
        <FadeIn>
          <div style={{ maxWidth:560, marginBottom:64 }}>
            <div className="eyebrow">Simple Process</div>
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'clamp(2rem,3vw,2.6rem)', fontWeight:900, color:'var(--earth)', marginBottom:14 }}>
              House-Hunting Made<br />Radically Simple
            </h2>
            <p style={{ color:'var(--text-muted)', lineHeight:1.7 }}>
              From searching to signing — we've cut out every unnecessary step so you can move in faster.
            </p>
          </div>
        </FadeIn>
        <FadeIn delay={100}>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:2, background:'var(--cream-dk)', borderRadius:20, overflow:'hidden' }}>
            {[
              { n:'01', icon:'', title:'Search Your Area',     desc:'Filter by neighborhood, price, and house type. Our map shows exactly where each property sits in Nairobi.' },
              { n:'02', icon:'', title:'Trust the Badge',      desc:'Every listing with our green Verified badge has been reviewed — property documents confirmed.' },
              { n:'03', icon:'', title:'Chat In-App',          desc:'Message landlords directly without sharing your phone number first. All conversations are logged to deter scammers.' },
              { n:'04', icon:'', title:'Book a Viewing',       desc:'Schedule a physical visit at your convenience. We send SMS reminders to both tenant and landlord.' },
              { n:'05', icon:'', title:'Review the Agreement', desc:'The landlord drafts the tenancy terms online. Read every clause before you commit to anything.' },
              { n:'06', icon:'', title:'Sign Digitally',       desc:'Both parties sign the agreement with a typed e-signature — legally binding, fully trackable, no printer needed.' },
            ].map((step, i) => (
              <div key={step.n}
                style={{ background:'var(--white)', padding:'44px 36px', transition:'background 0.3s' }}
                onMouseEnter={(e) => e.currentTarget.style.background='#fffdf8'}
                onMouseLeave={(e) => e.currentTarget.style.background='var(--white)'}
              >
                <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'4.5rem', fontWeight:900, color:'var(--cream-dk)', lineHeight:1, marginBottom:20 }}>{step.n}</div>
                <div style={{ width:50, height:50, background:'rgba(196,85,42,0.1)', borderRadius:13, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.4rem', marginBottom:18 }}>{step.icon}</div>
                <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)', marginBottom:10 }}>{step.title}</h3>
                <p style={{ fontSize:'0.875rem', lineHeight:1.7, color:'var(--text-muted)' }}>{step.desc}</p>
              </div>
            ))}
          </div>
        </FadeIn>
      </section>

      {/* ── TRUST SECTION ───────────────────────────── */}
      <section style={{ background:'var(--earth)', padding:'100px 80px', position:'relative', overflow:'hidden' }}>
        <div style={{ position:'absolute', top:'-200px', right:'-200px', width:600, height:600, background:'radial-gradient(circle,rgba(196,85,42,0.2) 0%,transparent 70%)', pointerEvents:'none' }} />
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:80, alignItems:'start', position:'relative', zIndex:1 }}>
          <FadeIn>
            <div>
              <div className="eyebrow" style={{ color:'var(--gold)' }}><span style={{ background:'var(--gold)', width:24, height:2, display:'inline-block', marginRight:10 }} />Our Anti-Con Framework</div>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'clamp(2rem,3vw,2.6rem)', fontWeight:900, color:'white', marginBottom:16, lineHeight:1.1 }}>
                We Take Fraud<br />Seriously — So<br />You Don't Have To
              </h2>
              <p style={{ color:'rgba(245,236,215,0.65)', lineHeight:1.7, marginBottom:40 }}>
                Kenya's real estate market has real trust problems. We built Nyumba ground-up with a verification-first philosophy.
              </p>
                {[
                { icon:'', title:'Community Flagging',           desc:'3 community flags automatically hides a listing for admin review, every time.' },
                { icon:'', title:'Transparent Agreements',       desc:'All tenancy terms are documented and digitally signed through the platform — nothing is verbal.' },
              ].map((feat) => (
                <div key={feat.title}
                  style={{ display:'flex', gap:18, alignItems:'flex-start', padding:'20px', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:13, marginBottom:12, transition:'all 0.3s', cursor:'default' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background='rgba(255,255,255,0.07)'; e.currentTarget.style.transform='translateX(4px)'; e.currentTarget.style.borderColor='rgba(212,168,83,0.3)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background='rgba(255,255,255,0.04)'; e.currentTarget.style.transform='none'; e.currentTarget.style.borderColor='rgba(255,255,255,0.06)'; }}
                >
                  <div style={{ width:46, height:46, background:'rgba(196,85,42,0.2)', borderRadius:12, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', flexShrink:0 }}>{feat.icon}</div>
                  <div>
                    <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'1rem', fontWeight:700, color:'white', marginBottom:5 }}>{feat.title}</div>
                    <p style={{ fontSize:'0.85rem', lineHeight:1.6, color:'rgba(245,236,215,0.6)' }}>{feat.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </FadeIn>

        </div>
      </section>

      {/* ── LANDLORD CTA ────────────────────────────── */}
      <section style={{ padding:'100px 80px 0' }}>
        <FadeIn>
          <div style={{ background:'linear-gradient(135deg,var(--terracotta) 0%,#8B2500 100%)', borderRadius:24, padding:80, display:'grid', gridTemplateColumns:'1fr 1fr', gap:60, alignItems:'center', position:'relative', overflow:'hidden' }}>
            <div style={{ position:'absolute', top:'-100px', right:'-100px', width:500, height:500, background:'radial-gradient(circle,rgba(255,255,255,0.07) 0%,transparent 70%)' }} />
            <div style={{ position:'relative', zIndex:1 }}>
              <div style={{ fontSize:'0.75rem', fontWeight:700, letterSpacing:'0.14em', textTransform:'uppercase', color:'rgba(245,236,215,0.7)', marginBottom:14, display:'flex', alignItems:'center', gap:10 }}>
                <span style={{ display:'inline-block', width:24, height:2, background:'rgba(245,236,215,0.7)' }} />For Landlords
              </div>
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'clamp(1.8rem,3vw,2.3rem)', fontWeight:900, color:'white', lineHeight:1.1, marginBottom:14 }}>
                Fill Your Vacancy<br />in Days, Not Months
              </h2>
              <p style={{ fontSize:'0.95rem', lineHeight:1.7, color:'rgba(245,236,215,0.75)', marginBottom:32 }}>
                Stop relying on agents taking 10% of your rent. Post directly on Nyumba and connect with pre-screened tenants who are ready to move in.
              </p>
              <Link to="/register?role=landlord"
                style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'15px 32px', border:'2px solid rgba(255,255,255,0.5)', color:'white', borderRadius:12, fontSize:'1rem', fontWeight:700, transition:'all 0.2s' }}
                onMouseEnter={(e) => { e.currentTarget.style.background='rgba(255,255,255,0.1)'; e.currentTarget.style.borderColor='white'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background='transparent'; e.currentTarget.style.borderColor='rgba(255,255,255,0.5)'; }}>
                Post Your Property Free →
              </Link>
            </div>
            <div style={{ position:'relative', zIndex:1, display:'flex', flexDirection:'column', gap:12 }}>
                {[
                { icon:'', title:'Easy Photo Upload',  desc:'Upload photos of your property directly from your phone' },
                { icon:'', title:'Targeted Reach',     desc:'Shown to tenants searching in your exact neighborhood' },
                { icon:'', title:'Direct Messaging',   desc:'Chat with prospective tenants — no middleman' },
                { icon:'', title:'Digital Agreements', desc:'Create and sign tenancy agreements through the platform' },
              ].map((f) => (
                <div key={f.title}
                  style={{ display:'flex', gap:14, alignItems:'center', padding:'16px 18px', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:12, transition:'all 0.2s', cursor:'default' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background='rgba(255,255,255,0.12)'; e.currentTarget.style.transform='translateX(4px)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background='rgba(255,255,255,0.07)'; e.currentTarget.style.transform='none'; }}
                >
                  <span style={{ fontSize:'1.3rem', width:40, textAlign:'center', flexShrink:0 }}>{f.icon}</span>
                  <div>
                    <div style={{ fontWeight:700, fontSize:'0.875rem', color:'white', marginBottom:2 }}>{f.title}</div>
                    <div style={{ fontSize:'0.78rem', color:'rgba(245,236,215,0.65)' }}>{f.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </FadeIn>
      </section>

      {/* ── TESTIMONIALS ────────────────────────────── */}
      <section style={{ padding:'100px 80px' }}>
        <FadeIn>
          <div style={{ maxWidth:480, marginBottom:48 }}>
            <div className="eyebrow">Real Stories</div>
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'clamp(2rem,3vw,2.6rem)', fontWeight:900, color:'var(--earth)' }}>
              Kenyans Are Finding<br />Homes with Nyumba
            </h2>
          </div>
        </FadeIn>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:24 }}>
            {[
            { stars:5, text:'I was tired of Roysambu agents demanding viewing fees then showing empty plots. With Nyumba I messaged the landlord, viewed in one day, and moved in within a week.', name:'Amina Wanjiku', role:'Tenant · Roysambu', color:'linear-gradient(135deg,#E87040,#D4A853)', emoji:'' },
            { stars:5, text:'As a landlord I used to depend on caretakers who brought unreliable tenants. Now I list on Nyumba and only speak with verified, serious inquiries. My current tenant paid 3 months upfront.', name:'Peter Kamau',    role:'Landlord · Embakasi', color:'linear-gradient(135deg,#5C7A5A,#4A7FA5)' },
            { stars:5, text:'The agreement feature saved me. I almost sent KSh 40,000 to a fake landlord on Facebook. On Nyumba, we signed a digital agreement before I moved anything. Game changer.', name:'Faith Nduta',    role:'Tenant · Kilimani', color:'linear-gradient(135deg,#C4552A,#5C7A5A)' },
          ].map((t) => (
            <FadeIn key={t.name}>
              <div style={{ padding:34, border:'1.5px solid var(--cream-dk)', borderRadius:18, background:'white', position:'relative', transition:'all 0.3s', cursor:'default' }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.transform='translateY(-4px)'; e.currentTarget.style.boxShadow='0 8px 32px rgba(196,85,42,0.1)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--cream-dk)'; e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='none'; }}>
                <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'5rem', lineHeight:1, color:'var(--cream-dk)', position:'absolute', top:18, right:26 }}>"</div>
                <div style={{ display:'flex', gap:3, marginBottom:14 }}>{'⭐'.repeat(t.stars)}</div>
                <p style={{ fontSize:'0.9rem', lineHeight:1.75, color:'var(--text-muted)', marginBottom:22, position:'relative', zIndex:1 }}>{t.text}</p>
                <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                  <div style={{ width:44, height:44, borderRadius:'50%', background:t.color, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.2rem' }}>{t.name ? t.name.charAt(0) : ''}</div>
                  <div>
                    <div style={{ fontWeight:700, fontSize:'0.9rem', color:'var(--earth)' }}>{t.name}</div>
                    <div style={{ fontSize:'0.78rem', color:'var(--text-muted)', marginTop:1 }}>{t.role}</div>
                  </div>
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* ── FOOTER ──────────────────────────────────── */}
      <footer style={{ background:'var(--earth)', color:'var(--cream)', padding:'72px 80px 36px' }}>
        <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr', gap:56, marginBottom:56 }}>
            <div>
            <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.7rem', fontWeight:900, color:'white', letterSpacing:'-0.02em', marginBottom:14 }}>
              Nyumb<span style={{ color:'var(--terracotta)' }}>a</span>
            </div>
            <p style={{ fontSize:'0.875rem', lineHeight:1.7, color:'rgba(245,236,215,0.6)', maxWidth:280, marginBottom:22 }}>
              Kenya's most trusted platform for finding and listing homes. No agents, no scams.
            </p>
            <div style={{ display:'flex', gap:9 }}>
              {[
                { name: 'Facebook', href: 'https://facebook.com/nyumba', emoji: 'F', bg:'#1877F2' },
                { name: 'Twitter', href: 'https://twitter.com/nyumba', emoji: '🐦', bg:'#1DA1F2' },
                { name: 'Instagram', href: 'https://instagram.com/nyumba', emoji: 'I', bg:'#C13584' },
                { name: 'WhatsApp', href: 'https://wa.me/', emoji: 'W', bg:'#25D366' },
              ].map((s,i) => (
                <a key={i} href={s.href} target="_blank" rel="noreferrer" aria-label={s.name} title={s.name} style={{ width:37, height:37, borderRadius:9, background:s.bg, color:'white', cursor:'pointer', fontSize:'1rem', fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', textDecoration:'none' }}
                  onMouseEnter={(e) => e.currentTarget.style.filter='brightness(1.1)'}
                  onMouseLeave={(e) => e.currentTarget.style.filter='none'}>
                  {s.emoji}
                </a>
              ))}
            </div>
          </div>
          {[
            { title:'For Tenants',  links:['Browse Listings','Map Search','Saved Homes','Tenant Guide','Report a Scam'] },
            { title:'For Landlords',links:['Post a Property','Landlord Dashboard','Verification','Digital Agreements','FAQs'] },
            { title:'Company',      links:['About Nyumba','How It Works','Safety Centre','Contact Us','Careers'] },
          ].map((col) => (
            <div key={col.title}>
              <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'0.95rem', fontWeight:700, color:'white', marginBottom:18 }}>{col.title}</div>
              <ul style={{ listStyle:'none', display:'flex', flexDirection:'column', gap:11 }}>
                {col.links.map((link) => (
                  <li key={link}>
                    <a href="#" style={{ fontSize:'0.875rem', color:'rgba(245,236,215,0.6)', textDecoration:'none', transition:'color 0.2s' }}
                      onMouseEnter={(e) => e.target.style.color='var(--gold)'}
                      onMouseLeave={(e) => e.target.style.color='rgba(245,236,215,0.6)'}>
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div style={{ paddingTop:28, borderTop:'1px solid rgba(255,255,255,0.07)', display:'flex', justifyContent:'space-between', alignItems:'center', fontSize:'0.78rem', color:'rgba(245,236,215,0.4)', flexWrap:'wrap', gap:12 }}>
          <span>© 2024 Nyumba Technologies Ltd. · Nairobi, Kenya · okukubrian743@gmail.com</span>
          <div style={{ display:'flex', gap:20 }}>
            {['Privacy Policy','Terms of Service','Cookie Policy'].map((l) => (
              <a key={l} href="#" style={{ color:'rgba(245,236,215,0.4)', textDecoration:'none', transition:'color 0.2s' }}
                onMouseEnter={(e) => e.target.style.color='var(--gold)'}
                onMouseLeave={(e) => e.target.style.color='rgba(245,236,215,0.4)'}>
                {l}
              </a>
            ))}
          </div>
        </div>
      </footer>

      <style>{`
        @keyframes shimmer { 0%,100%{background-position:200% 0} 50%{background-position:0% 0} }
        @media (max-width:1024px) {
          section { padding-left:40px !important; padding-right:40px !important; }
        }
        @media (max-width:768px) {
          section:first-child { grid-template-columns:1fr !important; }
          section:first-child > div:last-child { display:none !important; }
          footer { padding:48px 24px 28px !important; }
          footer > div:first-child { grid-template-columns:1fr !important; }
        }
      `}</style>
    </div>
  );
}
