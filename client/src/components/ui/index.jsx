import React, { forwardRef } from 'react';

// ── BUTTON ─────────────────────────────────────────────
export function Button({
  children, variant = 'primary', size = 'md',
  loading = false, fullWidth = false,
  className = '', ...props
}) {
  const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-xl border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2';

  const variants = {
    primary: 'bg-terracotta text-white border-transparent hover:bg-terracotta-lt shadow-sm hover:shadow-md focus:ring-terracotta',
    ghost:   'bg-transparent text-muted border-border hover:border-terracotta hover:text-terracotta',
    outline: 'bg-transparent text-earth border-earth hover:bg-earth hover:text-white',
    danger:  'bg-red-600 text-white border-transparent hover:bg-red-700',
    sage:    'bg-sage text-white border-transparent hover:bg-sage-lt',
    cream:   'bg-cream text-earth border-cream-dk hover:border-terracotta',
  };

  const sizes = {
    sm:  'px-3 py-2 text-sm rounded-lg',
    md:  'px-5 py-2.5 text-sm',
    lg:  'px-7 py-3.5 text-base rounded-xl',
    xl:  'px-9 py-4 text-base rounded-xl',
    icon:'p-2.5 rounded-lg',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${loading ? 'opacity-70 cursor-wait' : ''} ${className}`}
      style={{
        ...(variant === 'primary' ? { background:'var(--terracotta)', borderColor:'transparent', color:'white' } : {}),
        ...(variant === 'ghost'   ? { background:'transparent', borderColor:'var(--border)', color:'var(--text-muted)' } : {}),
        ...(variant === 'sage'    ? { background:'var(--sage)', color:'white' } : {}),
        ...(variant === 'cream'   ? { background:'var(--cream)', color:'var(--earth)', borderColor:'var(--cream-dk)' } : {}),
      }}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <span className="spinner" style={{ width:16, height:16 }} />}
      {children}
    </button>
  );
}

// ── INPUT ──────────────────────────────────────────────
export const Input = forwardRef(function Input({
  label, error, hint, prefix, suffix, className = '', ...props
}, ref) {
  return (
    <div className={className}>
      {label && (
        <label style={{ display:'block', fontSize:'0.78rem', fontWeight:600, letterSpacing:'0.06em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:8 }}>
          {label}
        </label>
      )}
      <div style={{ position:'relative', display:'flex', alignItems:'stretch' }}>
        {prefix && (
          <span style={{ display:'flex', alignItems:'center', padding:'0 12px', background:'var(--cream)', border:'1.5px solid var(--cream-dk)', borderRight:'none', borderRadius:'10px 0 0 10px', color:'var(--text-muted)', fontSize:'0.9rem' }}>
            {prefix}
          </span>
        )}
        <input
          ref={ref}
          style={{
            flex:1,
            padding:'12px 16px',
            border: `1.5px solid ${error ? '#e53e3e' : 'var(--cream-dk)'}`,
            borderRadius: prefix ? '0 10px 10px 0' : suffix ? '10px 0 0 10px' : '10px',
            fontSize:'0.95rem',
            color:'var(--text)',
            background:'var(--white)',
            outline:'none',
            transition:'border-color 0.2s',
          }}
          onFocus={(e) => { e.target.style.borderColor = error ? '#e53e3e' : 'var(--terracotta)'; }}
          onBlur={(e)  => { e.target.style.borderColor = error ? '#e53e3e' : 'var(--cream-dk)'; }}
          {...props}
        />
        {suffix && (
          <span style={{ display:'flex', alignItems:'center', padding:'0 12px', background:'var(--cream)', border:'1.5px solid var(--cream-dk)', borderLeft:'none', borderRadius:'0 10px 10px 0', color:'var(--text-muted)' }}>
            {suffix}
          </span>
        )}
      </div>
      {error && <p style={{ color:'#e53e3e', fontSize:'0.78rem', marginTop:5 }}>{error}</p>}
      {hint && !error && <p style={{ color:'var(--text-muted)', fontSize:'0.78rem', marginTop:5 }}>{hint}</p>}
    </div>
  );
});

// ── TEXTAREA ───────────────────────────────────────────
export const Textarea = forwardRef(function Textarea({ label, error, hint, rows = 4, className = '', ...props }, ref) {
  return (
    <div className={className}>
      {label && (
        <label style={{ display:'block', fontSize:'0.78rem', fontWeight:600, letterSpacing:'0.06em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:8 }}>
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        rows={rows}
        style={{
          width:'100%', padding:'12px 16px',
          border:`1.5px solid ${error ? '#e53e3e' : 'var(--cream-dk)'}`,
          borderRadius:'10px', fontSize:'0.95rem', color:'var(--text)',
          background:'var(--white)', outline:'none', resize:'vertical',
          transition:'border-color 0.2s', fontFamily:'inherit',
        }}
        onFocus={(e) => { e.target.style.borderColor = 'var(--terracotta)'; }}
        onBlur={(e)  => { e.target.style.borderColor = error ? '#e53e3e' : 'var(--cream-dk)'; }}
        {...props}
      />
      {error && <p style={{ color:'#e53e3e', fontSize:'0.78rem', marginTop:5 }}>{error}</p>}
      {hint  && <p style={{ color:'var(--text-muted)', fontSize:'0.78rem', marginTop:5 }}>{hint}</p>}
    </div>
  );
});

// ── SELECT ─────────────────────────────────────────────
export function Select({ label, error, className = '', children, ...props }) {
  return (
    <div className={className}>
      {label && (
        <label style={{ display:'block', fontSize:'0.78rem', fontWeight:600, letterSpacing:'0.06em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:8 }}>
          {label}
        </label>
      )}
      <select
        style={{
          width:'100%', padding:'12px 16px',
          border:`1.5px solid ${error ? '#e53e3e' : 'var(--cream-dk)'}`,
          borderRadius:'10px', fontSize:'0.95rem', color:'var(--text)',
          background:'var(--white)', outline:'none', cursor:'pointer',
          appearance:'none', fontFamily:'inherit',
        }}
        {...props}
      >
        {children}
      </select>
      {error && <p style={{ color:'#e53e3e', fontSize:'0.78rem', marginTop:5 }}>{error}</p>}
    </div>
  );
}

// ── MODAL ──────────────────────────────────────────────
export function Modal({ open, onClose, title, subtitle, children, size = 'md' }) {
  const sizes = { sm:'480px', md:'560px', lg:'720px', xl:'900px', full:'95vw' };

  if (!open) return null;

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position:'fixed', inset:0,
        background:'rgba(26,18,8,0.65)',
        backdropFilter:'blur(8px)',
        zIndex:1000,
        display:'flex', alignItems:'center', justifyContent:'center',
        padding:24, animation:'fadeIn 0.2s ease',
      }}
    >
      <div
        style={{
          background:'white',
          borderRadius:24,
          width:'100%',
          maxWidth: sizes[size],
          maxHeight:'90vh',
          overflowY:'auto',
          boxShadow:'0 40px 120px rgba(0,0,0,0.25)',
          animation:'fadeUp 0.3s ease',
        }}
      >
        {/* Header */}
        <div style={{ background:'var(--earth)', padding:'28px 32px', borderRadius:'24px 24px 0 0', position:'sticky', top:0 }}>
          <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:16 }}>
            <div>
              {subtitle && <div style={{ fontSize:'0.72rem', fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase', color:'var(--gold)', marginBottom:6 }}>{subtitle}</div>}
              <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.5rem', fontWeight:900, color:'white', margin:0 }}>{title}</h2>
            </div>
            <button
              onClick={onClose}
              style={{ width:36, height:36, borderRadius:'50%', background:'rgba(255,255,255,0.1)', border:'none', color:'white', fontSize:'1.1rem', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, transition:'background 0.2s' }}
              onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.2)'}
              onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
            >
              ×
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding:32 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

// ── TABS ───────────────────────────────────────────────
export function Tabs({ tabs, value, onChange }) {
  return (
    <div style={{ display:'flex', gap:4, background:'var(--cream)', padding:4, borderRadius:10, marginBottom:24 }}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          style={{
            flex:1, padding:'10px 16px', borderRadius:8, border:'none', cursor:'pointer',
            fontFamily:'inherit', fontSize:'0.875rem', fontWeight:600,
            background: value === tab.value ? 'white' : 'transparent',
            color: value === tab.value ? 'var(--terracotta)' : 'var(--text-muted)',
            boxShadow: value === tab.value ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
            transition:'all 0.2s',
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

// ── STAT CARD ──────────────────────────────────────────
export function StatCard({ icon, label, value, color = 'var(--earth)', highlight = false }) {
  return (
    <div style={{
      background: highlight ? 'var(--earth)' : 'var(--cream)',
      borderRadius:'var(--radius)',
      padding:20,
      textAlign:'center',
      border: highlight ? 'none' : '1px solid var(--cream-dk)',
    }}>
      <div style={{ fontSize:'1.6rem', marginBottom:8 }}>{icon}</div>
      <div style={{
        fontFamily:"'Playfair Display',serif",
        fontSize:'1.5rem', fontWeight:700,
        color: highlight ? 'var(--gold)' : color,
        lineHeight:1,
      }}>{value}</div>
      <div style={{ fontSize:'0.72rem', color: highlight ? 'rgba(245,236,215,0.6)' : 'var(--text-muted)', marginTop:4, letterSpacing:'0.04em' }}>{label}</div>
    </div>
  );
}

// ── AVATAR INITIALS ────────────────────────────────────
export function AvatarInitials({ name = '', size = 'md', src, style = {} }) {
  const initials = name.split(' ').map(n => n[0]).join('').substring(0,2).toUpperCase() || '?';
  const sizes = { sm:32, md:44, lg:64, xl:90 };
  const px = sizes[size] || 44;
  const fontSize = { sm:'0.7rem', md:'0.9rem', lg:'1.2rem', xl:'1.8rem' }[size] || '0.9rem';

  if (src) return <img src={src} alt={name} style={{ width:px, height:px, borderRadius:'50%', objectFit:'cover', ...style }} />;

  return (
    <div style={{
      width:px, height:px, borderRadius:'50%',
      background:'linear-gradient(135deg, var(--terracotta), var(--gold))',
      display:'flex', alignItems:'center', justifyContent:'center',
      color:'white', fontWeight:700, fontSize, flexShrink:0,
      ...style
    }}>
      {initials}
    </div>
  );
}

// ── LOADING SKELETON ────────────────────────────────────
export function Skeleton({ width = '100%', height = 20, radius = 8, className = '' }) {
  return (
    <div
      className={className}
      style={{
        width, height, borderRadius:radius,
        background:'linear-gradient(90deg, var(--cream) 25%, var(--cream-dk) 50%, var(--cream) 75%)',
        backgroundSize:'200% 100%',
        animation:'shimmer 1.5s infinite',
      }}
    />
  );
}

// ── VERIFIED BADGE ─────────────────────────────────────
export function VerifiedBadge({ size = 'sm' }) {
  const s = size === 'sm' ? { fontSize:'0.68rem', padding:'3px 8px' } : { fontSize:'0.8rem', padding:'5px 12px' };
  return (
    <span style={{
      display:'inline-flex', alignItems:'center', gap:4,
      background:'rgba(92,122,90,0.9)', color:'white',
      fontWeight:700, borderRadius:6, textTransform:'uppercase', letterSpacing:'0.06em',
      ...s,
    }}>
      Verified
    </span>
  );
}
