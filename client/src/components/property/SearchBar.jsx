import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Home, DollarSign } from 'lucide-react';

const PROPERTY_TYPES = [
  { value:'', label:'Any Type' },
  { value:'bedsitter',     label:'Bedsitter' },
  { value:'studio',        label:'Studio' },
  { value:'1_bedroom',     label:'1 Bedroom' },
  { value:'2_bedroom',     label:'2 Bedrooms' },
  { value:'3_bedroom',     label:'3 Bedrooms' },
  { value:'4_bedroom_plus',label:'4+ Bedrooms' },
  { value:'townhouse',     label:'Townhouse' },
  { value:'bungalow',      label:'Bungalow' },
];

const PRICE_RANGES = [
  { value:'', label:'Any Price' },
  { value:'0-10000',   label:'Under KSh 10K' },
  { value:'10000-20000',label:'KSh 10K – 20K' },
  { value:'20000-40000',label:'KSh 20K – 40K' },
  { value:'40000-80000',label:'KSh 40K – 80K' },
  { value:'80000-',    label:'Above KSh 80K' },
];

const QUICK_FILTERS = [
  { label:'All',           value:'' },
  { label:'Verified',     value:'verified' },
  { label:'Just Listed',  value:'new' },
  { label:'Water Incl.',  value:'water' },
  { label:'Wi-Fi',        value:'wifi' },
  { label:'Parking',      value:'parking' },
  { label:'Gated',        value:'gated' },
  { label:'Pet Friendly', value:'pets' },
];

export default function SearchBar({ initialValues = {}, onSearch, compact = false }) {
  const navigate = useNavigate();
  const [location,  setLocation]  = useState(initialValues.neighborhood || '');
  const [propType,  setPropType]  = useState(initialValues.type || '');
  const [priceRange,setPriceRange]= useState('');
  const [activeFilter, setActiveFilter] = useState('');

  const handleSearch = (e) => {
    e?.preventDefault();
    const params = new URLSearchParams();
    if (location)  params.set('neighborhood', location);
    if (propType)  params.set('type', propType);
    if (priceRange) {
      const [min, max] = priceRange.split('-');
      if (min) params.set('min_price', min);
      if (max) params.set('max_price', max);
    }
    if (activeFilter === 'verified') params.set('verified', 'true');

    if (onSearch) {
      onSearch(Object.fromEntries(params));
    } else {
      navigate(`/browse?${params.toString()}`);
    }
  };

  const fieldStyle = {
    flex:1, display:'flex', alignItems:'center', gap:10, padding:'0 20px',
    borderRight:'1px solid var(--cream-dk)', minWidth:0,
  };
  const inputStyle = {
    border:'none', outline:'none', width:'100%', fontSize:'0.95rem',
    color:'var(--text)', background:'transparent', fontFamily:'inherit',
  };
  const iconColor = 'var(--terracotta)';

  return (
    <div>
      <form
        onSubmit={handleSearch}
        style={{
          display:'flex', alignItems:'stretch',
          background:'white',
          border:'2px solid var(--cream-dk)',
          borderRadius:compact ? 12 : 14,
          overflow:'hidden',
          boxShadow:'0 4px 40px rgba(26,18,8,0.08)',
          transition:'border-color 0.2s, box-shadow 0.2s',
        }}
        onFocus={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.boxShadow='0 4px 40px rgba(196,85,42,0.12)'; }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { e.currentTarget.style.borderColor='var(--cream-dk)'; e.currentTarget.style.boxShadow='0 4px 40px rgba(26,18,8,0.08)'; } }}
      >
        {/* Location */}
        <div style={fieldStyle}>
          <MapPin size={18} color={iconColor} style={{ flexShrink:0 }} />
          <input
            type="text"
            placeholder="Neighborhood, estate or area…"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            style={{ ...inputStyle, padding: compact ? '14px 0' : '18px 0' }}
          />
        </div>

        {/* Property type */}
        <div style={{ ...fieldStyle, flex:'0 0 auto' }}>
          <Home size={18} color={iconColor} style={{ flexShrink:0 }} />
          <select
            value={propType}
            onChange={(e) => setPropType(e.target.value)}
            style={{ ...inputStyle, cursor:'pointer', color: propType ? 'var(--text)' : 'var(--text-muted)', padding: compact ? '14px 0' : '18px 0', minWidth:130 }}
          >
            {PROPERTY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        {/* Price */}
        <div style={{ ...fieldStyle, flex:'0 0 auto', borderRight:'none' }}>
          <DollarSign size={18} color={iconColor} style={{ flexShrink:0 }} />
          <select
            value={priceRange}
            onChange={(e) => setPriceRange(e.target.value)}
            style={{ ...inputStyle, cursor:'pointer', color: priceRange ? 'var(--text)' : 'var(--text-muted)', padding: compact ? '14px 0' : '18px 0', minWidth:140 }}
          >
            {PRICE_RANGES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>

        {/* Submit */}
        <button
          type="submit"
          style={{
            padding: compact ? '14px 24px' : '18px 32px',
            background:'var(--terracotta)', color:'white', border:'none',
            fontFamily:'inherit', fontSize:'0.95rem', fontWeight:700,
            cursor:'pointer', display:'flex', alignItems:'center', gap:8,
            whiteSpace:'nowrap', transition:'background 0.2s',
          }}
          onMouseEnter={(e) => e.currentTarget.style.background='var(--terracotta-lt)'}
          onMouseLeave={(e) => e.currentTarget.style.background='var(--terracotta)'}
        >
          <Search size={16} />
          {!compact && 'Search Homes'}
        </button>
      </form>

      {/* Quick filters */}
      {!compact && (
        <div style={{ display:'flex', gap:8, marginTop:14, flexWrap:'wrap' }}>
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => { setActiveFilter(f.value); handleSearch(); }}
              style={{
                padding:'6px 14px', borderRadius:30, fontSize:'0.82rem', fontWeight:500,
                cursor:'pointer', border:'1.5px solid', whiteSpace:'nowrap', transition:'all 0.2s',
                background: activeFilter === f.value ? 'var(--terracotta)' : 'white',
                borderColor: activeFilter === f.value ? 'var(--terracotta)' : 'var(--border)',
                color: activeFilter === f.value ? 'white' : 'var(--text-muted)',
              }}
              onMouseEnter={(e) => { if (activeFilter !== f.value) { e.target.style.borderColor='var(--terracotta)'; e.target.style.color='var(--terracotta)'; } }}
              onMouseLeave={(e) => { if (activeFilter !== f.value) { e.target.style.borderColor='var(--border)'; e.target.style.color='var(--text-muted)'; } }}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
