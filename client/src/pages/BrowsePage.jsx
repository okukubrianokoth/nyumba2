import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, Grid3X3, List, ChevronLeft, ChevronRight } from 'lucide-react';
import { propertiesAPI } from '../services/api';
import PropertyCard from '../components/property/PropertyCard';
import { useAuth } from '../context/AuthContext';
import SearchBar from '../components/property/SearchBar';

const NEIGHBORHOODS = ['Westlands','Kilimani','Roysambu','Kasarani','Karen','Embakasi','Ngong Road','Thika Road','Langata','Kiambu'];
const PROPERTY_TYPES = [
  { value:'bedsitter',label:'Bedsitter' },{ value:'studio',label:'Studio' },
  { value:'1_bedroom',label:'1 Bedroom' },{ value:'2_bedroom',label:'2 Bedrooms' },
  { value:'3_bedroom',label:'3 Bedrooms' },{ value:'4_bedroom_plus',label:'4+ Bedrooms' },
  { value:'townhouse',label:'Townhouse' },{ value:'bungalow',label:'Bungalow' },
];

export default function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [view,     setView]     = useState('grid');
  const [showFilters, setShowFilters] = useState(false); // This state is not used in the current component
  const [page,     setPage]     = useState(1);

  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);
  // Read filters from URL
  const filters = {
    neighborhood: searchParams.get('neighborhood') || '',
    type:         searchParams.get('type') || '',
    min_price:    searchParams.get('min_price') || '',
    max_price:    searchParams.get('max_price') || '',
    verified:     searchParams.get('verified') || '',
    sort:         searchParams.get('sort') || 'newest',
  };

  const [localFilters, setLocalFilters] = useState(filters);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['properties', 'browse', filters, page],
    queryFn: () => propertiesAPI.list({ ...filters, page, limit: 12 }),
    select: (res) => res.data.data,
    keepPreviousData: true,
  });

  const properties  = data?.properties || [];
  const pagination  = data?.pagination  || {};

  const applyFilter = (key, value) => {
    setLocalFilters(prev => ({ ...prev, [key]: value }));
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value); else params.delete(key);
    params.delete('page');
    setSearchParams(params);
    setPage(1);
  };

  const clearAll = () => {
    setLocalFilters({ neighborhood:'',type:'',min_price:'',max_price:'',verified:'',sort:'newest' });
    setSearchParams({});
    setPage(1);
  };

  const handleSearch = (params) => {
    const newParams = new URLSearchParams(params);
    setSearchParams(newParams);
    setPage(1);
  };

  const activeFilterCount = Object.values(filters).filter(v => v && v !== 'newest').length;

  return (
    <div className="page">
      {/* Header */}
      <div style={{ background:'var(--earth)', padding:'48px 80px 56px' }}>
        <div style={{ maxWidth:1200, margin:'0 auto' }}>
          <div style={{ fontSize:'0.75rem', fontWeight:700, letterSpacing:'0.12em', textTransform:'uppercase', color:'var(--gold)', marginBottom:12 }}>
            Browse Homes
          </div>
          <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'clamp(2rem,4vw,3rem)', fontWeight:900, color:'white', marginBottom:32, lineHeight:1.1 }}>
            Find Your Perfect Home<br />in Nairobi
          </h1>
          <SearchBar onSearch={handleSearch} initialValues={filters} />
        </div>
      </div>

      <div style={{ maxWidth:1440, margin:'0 auto', padding:'40px 80px' }}>
        <div style={{ display:'flex', gap:32, alignItems:'flex-start' }}>

          {/* ── SIDEBAR FILTERS ── */}
          <aside style={{
            width:280, flexShrink:0, position:'sticky', top:90,
            background:'white', borderRadius:16, border:'1px solid var(--cream-dk)',
            overflow:'hidden', boxShadow:'0 2px 16px rgba(26,18,8,0.05)',
          }}>
            <div style={{ padding:'20px 24px', borderBottom:'1px solid var(--cream-dk)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <span style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', fontSize:'1rem' }}>Filters</span>
              {activeFilterCount > 0 && (
                <button onClick={clearAll} style={{ fontSize:'0.78rem', color:'var(--terracotta)', background:'none', border:'none', cursor:'pointer', fontWeight:600 }}>
                  Clear all ({activeFilterCount})
                </button>
              )}
            </div>

            <div style={{ padding:24 }}>
              {/* Neighborhood */}
              <div style={{ marginBottom:28 }}>
                <div style={{ fontSize:'0.75rem', fontWeight:700, letterSpacing:'0.08em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:12 }}>Neighborhood</div>
                <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                  {NEIGHBORHOODS.map(n => (
                    <label key={n} style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer', padding:'6px 0' }}>
                      <input
                        type="radio"
                        name="neighborhood"
                        checked={filters.neighborhood === n}
                        onChange={() => applyFilter('neighborhood', filters.neighborhood === n ? '' : n)}
                        style={{ accentColor:'var(--terracotta)', width:16, height:16 }}
                      />
                      <span style={{ fontSize:'0.875rem', color: filters.neighborhood === n ? 'var(--terracotta)' : 'var(--text)', fontWeight: filters.neighborhood === n ? 600 : 400 }}>{n}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ height:1, background:'var(--cream-dk)', marginBottom:24 }} />

              {/* Property Type */}
              <div style={{ marginBottom:28 }}>
                <div style={{ fontSize:'0.75rem', fontWeight:700, letterSpacing:'0.08em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:12 }}>Property Type</div>
                <div style={{ display:'flex', flexWrap:'wrap', gap:7 }}>
                  {PROPERTY_TYPES.map(t => (
                    <button key={t.value} onClick={() => applyFilter('type', filters.type === t.value ? '' : t.value)}
                      style={{ padding:'5px 12px', borderRadius:20, fontSize:'0.78rem', fontWeight:500, cursor:'pointer', border:'1.5px solid', transition:'all 0.2s',
                        background: filters.type === t.value ? 'var(--terracotta)' : 'transparent',
                        borderColor: filters.type === t.value ? 'var(--terracotta)' : 'var(--border)',
                        color: filters.type === t.value ? 'white' : 'var(--text-muted)',
                      }}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ height:1, background:'var(--cream-dk)', marginBottom:24 }} />

              {/* Price Range */}
              <div style={{ marginBottom:28 }}>
                <div style={{ fontSize:'0.75rem', fontWeight:700, letterSpacing:'0.08em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:12 }}>Price Range (KSh/mo)</div>
                <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                  <input type="number" placeholder="Min" value={localFilters.min_price}
                    onChange={(e) => setLocalFilters(p => ({ ...p, min_price:e.target.value }))}
                    onBlur={() => applyFilter('min_price', localFilters.min_price)}
                    style={{ flex:1, padding:'9px 12px', border:'1.5px solid var(--cream-dk)', borderRadius:9, fontSize:'0.85rem', outline:'none', fontFamily:'inherit' }}
                  />
                  <span style={{ color:'var(--text-muted)', fontSize:'0.8rem' }}>–</span>
                  <input type="number" placeholder="Max" value={localFilters.max_price}
                    onChange={(e) => setLocalFilters(p => ({ ...p, max_price:e.target.value }))}
                    onBlur={() => applyFilter('max_price', localFilters.max_price)}
                    style={{ flex:1, padding:'9px 12px', border:'1.5px solid var(--cream-dk)', borderRadius:9, fontSize:'0.85rem', outline:'none', fontFamily:'inherit' }}
                  />
                </div>
              </div>

              <div style={{ height:1, background:'var(--cream-dk)', marginBottom:24 }} />

              {/* Verified only */}
              <label style={{ display:'flex', alignItems:'center', gap:12, cursor:'pointer', padding:'4px 0' }}>
                <div
                  onClick={() => applyFilter('verified', filters.verified === 'true' ? '' : 'true')}
                  style={{ width:44, height:24, borderRadius:12, background: filters.verified === 'true' ? 'var(--terracotta)' : 'var(--cream-dk)', position:'relative', cursor:'pointer', transition:'background 0.2s', flexShrink:0 }}>
                  <div style={{ width:18, height:18, background:'white', borderRadius:'50%', position:'absolute', top:3, left: filters.verified === 'true' ? 23 : 3, transition:'left 0.2s', boxShadow:'0 1px 4px rgba(0,0,0,0.2)' }} />
                </div>
                <span style={{ fontSize:'0.875rem', color:'var(--text)', fontWeight:500 }}>Verified listings only</span>
              </label>
            </div>
          </aside>

          {/* ── MAIN CONTENT ── */}
          <div style={{ flex:1, minWidth:0 }}>
            {/* Toolbar */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:24, flexWrap:'wrap', gap:12 }}>
              <div style={{ fontSize:'0.9rem', color:'var(--text-muted)' }}>
                {isFetching ? 'Loading…' : `${pagination.total || 0} homes found${filters.neighborhood ? ` in ${filters.neighborhood}` : ''}`}
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                <select value={filters.sort} onChange={(e) => applyFilter('sort', e.target.value)}
                  style={{ padding:'8px 14px', border:'1.5px solid var(--border)', borderRadius:9, fontSize:'0.875rem', color:'var(--text)', background:'white', outline:'none', cursor:'pointer', fontFamily:'inherit' }}>
                  <option value="newest">Newest First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="popular">Most Popular</option>
                </select>
                <div style={{ display:'flex', border:'1.5px solid var(--border)', borderRadius:9, overflow:'hidden' }}>
                  {[['grid',<Grid3X3 size={16}/>],['list',<List size={16}/>]].map(([v,icon]) => (
                    <button key={v} onClick={() => setView(v)}
                      style={{ padding:'8px 12px', border:'none', cursor:'pointer', transition:'all 0.2s', background: view===v ? 'var(--earth)' : 'white', color: view===v ? 'white' : 'var(--text-muted)' }}>
                      {icon}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Properties */}
            {isLoading ? (
              <div style={{ display:'grid', gridTemplateColumns: view==='grid' ? 'repeat(3,1fr)' : '1fr', gap:20 }}>
                {[1,2,3,4,5,6].map(i => (
                  <div key={i} style={{ background:'white', borderRadius:16, overflow:'hidden', height:320 }}>
                    <div style={{ height:180, background:'var(--cream-dk)' }} />
                    <div style={{ padding:18 }}>
                      <div style={{ height:14, background:'var(--cream-dk)', borderRadius:7, marginBottom:10 }} />
                      <div style={{ height:18, background:'var(--cream-dk)', borderRadius:7, width:'60%' }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : properties.length === 0 ? (
              <div className="empty-state" style={{ marginTop:80 }}>
                <div className="icon"></div>
                <h3>No homes found</h3>
                <p>Try adjusting your filters or searching a different area.</p>
                <button onClick={clearAll} style={{ marginTop:20, padding:'10px 28px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:9, fontWeight:600, cursor:'pointer' }}>
                  Clear Filters
                </button>
              </div>
            ) : (
              <div style={{ display:'grid', gridTemplateColumns: view==='grid' ? 'repeat(auto-fill,minmax(300px,1fr))' : '1fr', gap: view==='grid' ? 22 : 14 }}>
                {properties.map(p => <PropertyCard key={p.id} property={p} />)}
              </div>
            )}

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div style={{ display:'flex', justifyContent:'center', alignItems:'center', gap:8, marginTop:48 }}>
                <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={page===1}
                  style={{ width:40, height:40, borderRadius:9, border:'1.5px solid var(--border)', background:'white', cursor: page===1 ? 'not-allowed' : 'pointer', opacity: page===1 ? 0.4 : 1, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: pagination.pages }, (_, i) => i + 1)
                  .filter(n => n === 1 || n === pagination.pages || Math.abs(n - page) <= 2)
                  .map((n, idx, arr) => (
                    <React.Fragment key={n}>
                      {idx > 0 && arr[idx-1] !== n-1 && <span style={{ color:'var(--text-muted)' }}>…</span>}
                      <button onClick={() => setPage(n)}
                        style={{ width:40, height:40, borderRadius:9, border:'1.5px solid', cursor:'pointer', fontWeight:600, fontSize:'0.875rem', transition:'all 0.2s',
                          background: n===page ? 'var(--terracotta)' : 'white',
                          borderColor: n===page ? 'var(--terracotta)' : 'var(--border)',
                          color: n===page ? 'white' : 'var(--text)',
                        }}>
                        {n}
                      </button>
                    </React.Fragment>
                  ))}
                <button onClick={() => setPage(p => Math.min(pagination.pages,p+1))} disabled={page===pagination.pages}
                  style={{ width:40, height:40, borderRadius:9, border:'1.5px solid var(--border)', background:'white', cursor: page===pagination.pages ? 'not-allowed' : 'pointer', opacity: page===pagination.pages ? 0.4 : 1, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
