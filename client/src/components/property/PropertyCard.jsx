import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, MapPin, Bed, Bath, Maximize2, MessageCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { propertiesAPI } from '../../services/api';
import { VerifiedBadge } from '../ui';
import toast from 'react-hot-toast';

const TYPE_EMOJI = { bedsitter:'', studio:'', '1_bedroom':'', '2_bedroom':'', '3_bedroom':'', '4_bedroom_plus':'', townhouse:'', bungalow:'' };
const TYPE_LABEL = { bedsitter:'Bedsitter', studio:'Studio', '1_bedroom':'1 Bed', '2_bedroom':'2 Beds', '3_bedroom':'3 Beds', '4_bedroom_plus':'4+ Beds', townhouse:'Townhouse', bungalow:'Bungalow' };
const GRADIENTS  = ['linear-gradient(135deg,#3d1a00,#7a3520)','linear-gradient(135deg,#0d2e1a,#1a5c35)','linear-gradient(135deg,#101a30,#1a3060)','linear-gradient(135deg,#1a1040,#3a2080)','linear-gradient(135deg,#0a2010,#1a4a25)','linear-gradient(135deg,#2e1400,#6b3010)'];

function getGradient(id = '') {
  const idx = id.charCodeAt(0) % GRADIENTS.length;
  return GRADIENTS[idx];
}

const isVideoUrl = (url = '') => /\.(mp4|mov|webm|m4v|ogg|avi)(\?.*)?$/i.test(url);

export default function PropertyCard({ property, onSaveToggle }) {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [saved,   setSaved]   = useState(property.is_saved || false);
  const [saving,  setSaving]  = useState(false);

  const isNew = property.created_at &&
    (Date.now() - new Date(property.created_at).getTime()) < 7 * 24 * 60 * 60 * 1000;

  const handleSave = async (e) => {
    e.stopPropagation();
    if (!isLoggedIn) { toast.error('Log in to save homes'); navigate('/login'); return; }
    setSaving(true);
    try {
      const { data } = await propertiesAPI.toggleSave(property.id);
      setSaved(data.saved);
      toast.success(data.saved ? 'Saved to your homes ❤️' : 'Removed from saved');
      onSaveToggle?.(property.id, data.saved);
    } catch (err) {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleMessage = (e) => {
    e.stopPropagation();
    if (!isLoggedIn) { navigate('/login'); return; }
    navigate(`/property/${property.id}?action=message`);
  };

  return (
    <div
      onClick={() => navigate(`/property/${property.id}`)}
      style={{
        background:'white',
        borderRadius:18,
        overflow:'hidden',
        boxShadow:'0 2px 16px rgba(26,18,8,0.06)',
        border:'1px solid transparent',
        cursor:'pointer',
        transition:'all 0.25s',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform='translateY(-5px)'; e.currentTarget.style.boxShadow='0 16px 48px rgba(26,18,8,0.14)'; e.currentTarget.style.borderColor='var(--cream-dk)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.boxShadow='0 2px 16px rgba(26,18,8,0.06)'; e.currentTarget.style.borderColor='transparent'; }}
    >
      {/* Image */}
      <div style={{ height:200, position:'relative', overflow:'hidden' }}>
        {property.cover_image_url ? (
          isVideoUrl(property.cover_image_url) ? (
            <video autoPlay muted loop playsInline style={{ width:'100%', height:'100%', objectFit:'cover' }}>
              <source src={property.cover_image_url} />
              Your browser does not support this video.
            </video>
          ) : (
            <img src={property.cover_image_url} alt={property.title} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
          )
        ) : (
          <div style={{ width:'100%', height:'100%', background:getGradient(property.id), display:'flex', alignItems:'center', justifyContent:'center', fontSize:'3.5rem' }}>
            {TYPE_EMOJI[property.property_type] || ''}
          </div>
        )}

        {/* Badges */}
        <div style={{ position:'absolute', top:12, left:12, display:'flex', gap:6, flexWrap:'wrap' }}>
          {property.verified && <VerifiedBadge />}
          {isNew && <span className="badge badge-new">New</span>}
          {property.flag_count >= 3 && <span className="badge" style={{ background:'rgba(197,48,48,0.9)', color:'white' }}>Flagged</span>}
        </div>

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={saving}
          style={{ position:'absolute', top:12, right:12, width:36, height:36, borderRadius:'50%', background:'rgba(255,255,255,0.92)', border:'none', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', transition:'all 0.2s', fontSize:'1rem' }}
          onMouseEnter={(e) => { e.currentTarget.style.background='white'; e.currentTarget.style.transform='scale(1.1)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background='rgba(255,255,255,0.92)'; e.currentTarget.style.transform='scale(1)'; }}
        >
          <Heart size={16} fill={saved ? '#C4552A' : 'none'} color={saved ? '#C4552A' : '#666'} />
        </button>
      </div>

      {/* Body */}
      <div style={{ padding:20 }}>
        {/* Location */}
        <div style={{ display:'flex', alignItems:'center', gap:4, fontSize:'0.73rem', fontWeight:600, letterSpacing:'0.06em', textTransform:'uppercase', color:'var(--text-muted)', marginBottom:6 }}>
          <MapPin size={11} />
          {property.neighborhood}, {property.city || 'Nairobi'}
        </div>

        {/* Title */}
        <h3 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.1rem', fontWeight:700, color:'var(--earth)', marginBottom:10, lineHeight:1.3, display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden' }}>
          {property.title}
        </h3>

        {/* Specs */}
        <div style={{ display:'flex', gap:14, marginBottom:12, flexWrap:'wrap' }}>
          <span style={{ fontSize:'0.78rem', color:'var(--text-muted)', display:'flex', alignItems:'center', gap:4 }}>
            {TYPE_LABEL[property.property_type] || property.property_type}
          </span>
          {property.bedrooms !== undefined && (
            <span style={{ fontSize:'0.78rem', color:'var(--text-muted)', display:'flex', alignItems:'center', gap:4 }}>
              <Bed size={13} /> {property.bedrooms}
            </span>
          )}
          {property.bathrooms && (
            <span style={{ fontSize:'0.78rem', color:'var(--text-muted)', display:'flex', alignItems:'center', gap:4 }}>
              <Bath size={13} /> {property.bathrooms}
            </span>
          )}
          {property.size_sqm && (
            <span style={{ fontSize:'0.78rem', color:'var(--text-muted)', display:'flex', alignItems:'center', gap:4 }}>
              <Maximize2 size={12} /> {property.size_sqm}m²
            </span>
          )}
        </div>

        {/* Amenity tags */}
        {property.amenities?.length > 0 && (
          <div style={{ display:'flex', gap:5, flexWrap:'wrap', marginBottom:14 }}>
            {(Array.isArray(property.amenities) ? property.amenities : JSON.parse(property.amenities || '[]'))
              .slice(0, 3).map((a, i) => (
              <span key={i} className="tag">{a}</span>
            ))}
          </div>
        )}

        {/* Footer */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', paddingTop:14, borderTop:'1px solid var(--cream-dk)' }}>
          <div>
            <div style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--terracotta)', lineHeight:1 }}>
              KSh {Number(property.rent_amount).toLocaleString()}
            </div>
            <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>per month</div>
          </div>

          <button
            onClick={handleMessage}
            style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', background:'var(--earth)', color:'white', border:'none', borderRadius:9, fontSize:'0.8rem', fontWeight:600, cursor:'pointer', transition:'all 0.2s' }}
            onMouseEnter={(e) => { e.currentTarget.style.background='var(--terracotta)'; e.currentTarget.style.transform='translateY(-1px)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background='var(--earth)'; e.currentTarget.style.transform='none'; }}
          >
            <MessageCircle size={14} /> Enquire
          </button>
        </div>
      </div>
    </div>
  );
}
