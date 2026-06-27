import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropzone } from 'react-dropzone';
import { Upload, X, Plus, ChevronRight, ChevronLeft } from 'lucide-react';
import { propertiesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Input, Textarea, Select, Button } from '../components/ui';
import toast from 'react-hot-toast';

const STEPS = ['Photos & Video', 'Basic Info', 'Location', 'Pricing & Rooms', 'Amenities', 'Review'];

const PROPERTY_TYPES = [
  { value:'single_room',    label:'Single Room' },
  { value:'bedsitter',      label:'Bedsitter' },
  { value:'studio',         label:'Studio' },
  { value:'1_bedroom',      label:'1 Bedroom' },
  { value:'2_bedroom',      label:'2 Bedrooms' },
  { value:'3_bedroom',      label:'3 Bedrooms' },
  { value:'4_bedroom_plus', label:'4+ Bedrooms' },
  { value:'townhouse',      label:'Townhouse' },
  { value:'bungalow',       label:'Bungalow' },
];

const NEIGHBORHOODS = [
  'Westlands','Kilimani','Roysambu','Kasarani','Karen','Embakasi',
  'Ngong Road','Thika Road','Langata','Kiambu','Eastleigh','Ruaka',
  'Rongai','Syokimau','Githurai','Donholm','South B','South C',
  'Lavington','Kileleshwa','Parklands','Pangani','Huruma','Zimmerman',
];

const AMENITY_OPTIONS = [
  'Parking','Covered Parking',
  'Security','CCTV','Gated Compound',
  'Lift/Elevator','Balcony','Rooftop',
  'Garden','Swimming Pool','Gym',
  'Fibre Wi-Fi','Wi-Fi Ready',
  'En-suite','DSQ','Furnished',
  'Pet Friendly','Children Friendly',
  'Shopping Nearby','Public Transport',
];

export default function AddPropertyPage() {
  const navigate     = useNavigate();
  const { user }     = useAuth();
  const queryClient  = useQueryClient();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    title:'', description:'',
    property_type:'', neighborhood:'', address:'', city:'Nairobi', county:'Nairobi',
    latitude:'', longitude:'',
    rent_amount:'', deposit_amount:'',
    bedrooms:0, bathrooms:1, floor_number:'', total_floors:'', size_sqm:'',
    furnished: false, min_stay_months:6, available_from:'',
    amenities:[],
  });
  const [images,  setImages]  = useState([]);
  const [previews,setPreviews]= useState([]);
  const [errors,  setErrors]  = useState({});

  const set = (k) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm(p => ({ ...p, [k]: val }));
    setErrors(p => ({ ...p, [k]: '' }));
  };

  const toggleAmenity = (a) => {
    setForm(p => ({
      ...p,
      amenities: p.amenities.includes(a)
        ? p.amenities.filter(x => x !== a)
        : [...p.amenities, a],
    }));
  };

  const isVideoFile = (file) => file?.type?.startsWith('video/');

  const onDrop = useCallback((accepted) => {
    setImages(prev => [...prev, ...accepted]);
    accepted.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => setPreviews(prev => [...prev, e.target.result]);
      reader.readAsDataURL(file);
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept:{ 'image/*':[], 'video/*':[] }, maxFiles:10, maxSize:10*1024*1024,
  });

  const removeImage = (idx) => {
    setImages(p => p.filter((_,i) => i !== idx));
    setPreviews(p => p.filter((_,i) => i !== idx));
  };

  const validate = () => {
    const err = {};
    if (step === 1) { // Basic Info
      if (!form.title.trim())        err.title         = 'Title required';
      if (!form.property_type)       err.property_type = 'Select a property type';
      if (!form.description.trim())  err.description   = 'Description required';
    }
    if (step === 2) { // Location
      if (!form.neighborhood) err.neighborhood = 'Select a neighborhood';
      if (!form.address.trim())    err.address       = 'Address required';
    }
    if (step === 3) { // Pricing & Rooms
      if (!form.rent_amount || parseFloat(form.rent_amount) < 500) err.rent_amount = 'Valid rent required (min KSh 500)';
    }
    return err;
  };

  const nextStep = () => {
    const err = validate();
    if (Object.keys(err).length) { setErrors(err); return; }
    setStep(p => Math.min(p + 1, STEPS.length - 1));
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();

      // Append all form text fields
      Object.keys(form).forEach(key => {
        // Handle arrays like amenities
        if (key === 'amenities') {
          form[key].forEach(amenity => formData.append('amenities[]', amenity));
        }
        // Handle boolean values
        else if (typeof form[key] === 'boolean') {
          formData.append(key, form[key] ? 'true' : 'false');
        }
        // Handle other non-empty values
        else if (form[key] !== undefined && form[key] !== null && form[key] !== '') {
          formData.append(key, form[key]);
        }
      });

      // Append images and videos to their respective Multer fields
      images.forEach(file => {
        if (isVideoFile(file)) {
          formData.append('videos', file); // Multer expects 'videos' field
        } else {
          formData.append('images', file); // Multer expects 'images' field
        }
      });

      const { data } = await propertiesAPI.create(formData);
      return data.data.property;
    },
    onSuccess: (property) => {
      queryClient.invalidateQueries(['properties']);
      queryClient.invalidateQueries(['dashboard']);
      toast.success('Property submitted for review! We\'ll notify you in 24–48 hours.');
      navigate('/dashboard/listings');
    },
    onError: (err) => {
      const backendErrors = err.response?.data?.errors;
      if (backendErrors && Array.isArray(backendErrors)) {
        const newErrors = {};
        backendErrors.forEach(error => {
          if (error.field) {
            newErrors[error.field] = error.msg;
          }
        });
        setErrors(newErrors);
        toast.error(err.response?.data?.message || 'Validation failed');
      } else {
        toast.error(err.response?.data?.message || 'Failed to create listing');
      }
    },
  });

  const stepStyle = (i) => ({
    display:'flex', alignItems:'center', gap:8, fontSize:'0.8rem', fontWeight:600,
    color: i < step ? 'var(--sage)' : i === step ? 'var(--terracotta)' : 'var(--text-muted)',
  });

  return (
    <div className="page">
      {/* Header */}
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <button onClick={() => navigate('/dashboard')}
          style={{ display:'flex', alignItems:'center', gap:6, color:'rgba(245,236,215,0.6)', background:'none', border:'none', cursor:'pointer', fontSize:'0.875rem', marginBottom:20 }}>
          ← Back to Dashboard
        </button>
        <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'white', marginBottom:8 }}>
          Add New Property
        </h1>
        <p style={{ color:'rgba(245,236,215,0.65)' }}>Post your vacant house and connect directly with tenants.</p>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'40px 80px' }}>
        {/* Step indicator */}
        <div style={{ display:'flex', gap:0, marginBottom:40, overflow:'hidden', background:'var(--cream)', borderRadius:12, padding:'16px 24px', border:'1px solid var(--cream-dk)', flexWrap:'wrap', rowGap:10 }}>
          {STEPS.map((s, i) => (
            <React.Fragment key={s}>
              <div style={stepStyle(i)}>
                <div style={{ width:26, height:26, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.75rem', fontWeight:700, flexShrink:0,
                  background: i < step ? 'var(--sage)' : i === step ? 'var(--terracotta)' : 'var(--cream-dk)',
                  color: i <= step ? 'white' : 'var(--text-muted)',
                }}>
                    {i + 1}
                </div>
                {s}
              </div>
              {i < STEPS.length - 1 && <ChevronRight size={14} color="var(--cream-dk)" style={{ margin:'0 6px', alignSelf:'center' }} />}
            </React.Fragment>
          ))}
        </div>

        {/* ── STEP 0: Photos & Video ── */}
        {step === 0 && (
          <div style={{ animation:'fadeUp 0.4s ease' }}>
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.4rem', fontWeight:700, color:'var(--earth)', marginBottom:8 }}>Property Media</h2>
            <p style={{ color:'var(--text-muted)', fontSize:'0.9rem', marginBottom:24 }}>Upload up to 10 photos or short videos of your vacant house.</p>

            <div {...getRootProps()} style={{
              border:`2px dashed ${isDragActive ? 'var(--terracotta)' : 'var(--cream-dk)'}`,
              borderRadius:16, padding:48, textAlign:'center', cursor:'pointer', transition:'all 0.2s',
              background: isDragActive ? 'rgba(196,85,42,0.04)' : 'var(--cream)',
              marginBottom:24,
            }}>
              <input {...getInputProps()} />
              <Upload size={32} color={isDragActive ? 'var(--terracotta)' : 'var(--text-muted)'} style={{ margin:'0 auto 12px' }} />
              <p style={{ fontWeight:600, color:'var(--text)', marginBottom:4 }}>
                {isDragActive ? 'Drop photos or videos here…' : 'Drag & drop photos or videos here, or click to browse'}
              </p>
              <p style={{ fontSize:'0.8rem', color:'var(--text-muted)' }}>JPG, PNG, WEBP, MP4, MOV, WEBM — up to 10 files, 10MB each</p>
            </div>

            {previews.length > 0 && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(140px,1fr))', gap:12 }}>
                {previews.map((src, i) => (
                  <div key={i} style={{ position:'relative', borderRadius:12, overflow:'hidden', aspectRatio:'4/3' }}>
                    {isVideoFile(images[i]) ? (
                      <video controls muted playsInline style={{ width:'100%', height:'100%', objectFit:'cover' }}>
                        <source src={src} type={images[i]?.type} />
                      </video>
                    ) : (
                      <img src={src} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                    )}
                    <button onClick={() => removeImage(i)}
                      style={{ position:'absolute', top:6, right:6, width:26, height:26, borderRadius:'50%', background:'rgba(26,18,8,0.75)', border:'none', color:'white', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── STEP 1: Basic Info ── */}
        {step === 1 && (
          <div style={{ animation:'fadeUp 0.4s ease' }}>
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.4rem', fontWeight:700, color:'var(--earth)', marginBottom:24 }}>Basic Information</h2>
            <Input label="Listing Title *" placeholder="e.g. Modern 2-Bedroom Apartment in Westlands"
              value={form.title} onChange={set('title')} error={errors.title} style={{ marginBottom:18 }} />
            <Select label="Property Type *" value={form.property_type} onChange={set('property_type')} error={errors.property_type} style={{ marginBottom:18 }}>
              <option value="">Select type…</option>
              {PROPERTY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
            <Textarea label="Description *" rows={5} value={form.description} onChange={set('description')} error={errors.description}
              placeholder="Describe the property — layout, surroundings, proximity to amenities, condition, etc."
              style={{ marginBottom:18 }} />
          </div>
        )}

        {/* ── STEP 2: Location ── */}
        {step === 2 && (
          <div style={{ animation:'fadeUp 0.4s ease' }}>
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.4rem', fontWeight:700, color:'var(--earth)', marginBottom:24 }}>Location</h2>
            <Select label="Neighborhood *" value={form.neighborhood} onChange={set('neighborhood')} error={errors.neighborhood} style={{ marginBottom:18 }}>
              <option value="">Select neighborhood…</option>
              {NEIGHBORHOODS.map(n => <option key={n} value={n}>{n}</option>)}
            </Select>
            <Textarea label="Full Address *" rows={2} value={form.address} onChange={set('address')} error={errors.address}
              placeholder="e.g. Apt 4B, Westlands Heights, Ring Road, Westlands, Nairobi"
              style={{ marginBottom:18 }} />
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:18 }}>
              <Input label="City" value={form.city} onChange={set('city')} />
              <Input label="County" value={form.county} onChange={set('county')} />
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
              <Input label="Latitude (optional)" type="number" step="any" placeholder="-1.2921" value={form.latitude} onChange={set('latitude')} hint="For map pin accuracy" />
              <Input label="Longitude (optional)" type="number" step="any" placeholder="36.8219" value={form.longitude} onChange={set('longitude')} />
            </div>
          </div>
        )}

        {/* ── STEP 3: Details & Pricing ── */}
        {step === 3 && (
          <div style={{ animation:'fadeUp 0.4s ease' }}>
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.4rem', fontWeight:700, color:'var(--earth)', marginBottom:24 }}>Price & Rooms</h2>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:18 }}>
              <Input label="Monthly Rent (KSh) *" type="number" placeholder="25000" value={form.rent_amount} onChange={set('rent_amount')} error={errors.rent_amount} />
              <Input label="Security Deposit (KSh)" type="number" placeholder="25000" value={form.deposit_amount} onChange={set('deposit_amount')} hint="Usually equal to 1 month rent" />
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14, marginBottom:18 }}>
              <div>
                <div style={{ fontSize:'0.78rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', color:'var(--text-muted)', marginBottom:8 }}>Bedrooms</div>
                <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                  {[0,1,2,3,4,5].map(n => (
                    <button key={n} type="button" onClick={() => setForm(p => ({ ...p, bedrooms:n }))}
                      style={{ width:40, height:40, borderRadius:9, border:'1.5px solid', fontSize:'0.9rem', fontWeight:600, cursor:'pointer', transition:'all 0.15s',
                        background: form.bedrooms===n ? 'var(--terracotta)' : 'white',
                        borderColor: form.bedrooms===n ? 'var(--terracotta)' : 'var(--border)',
                        color: form.bedrooms===n ? 'white' : 'var(--text)',
                      }}>
                      {n === 0 ? '—' : n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize:'0.78rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', color:'var(--text-muted)', marginBottom:8 }}>Bathrooms</div>
                <div style={{ display:'flex', gap:6 }}>
                  {[1,2,3,4].map(n => (
                    <button key={n} type="button" onClick={() => setForm(p => ({ ...p, bathrooms:n }))}
                      style={{ width:40, height:40, borderRadius:9, border:'1.5px solid', fontSize:'0.9rem', fontWeight:600, cursor:'pointer', transition:'all 0.15s',
                        background: form.bathrooms===n ? 'var(--terracotta)' : 'white',
                        borderColor: form.bathrooms===n ? 'var(--terracotta)' : 'var(--border)',
                        color: form.bathrooms===n ? 'white' : 'var(--text)',
                      }}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <Input label="Size (m²)" type="number" placeholder="65" value={form.size_sqm} onChange={set('size_sqm')} />
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:14, marginBottom:18 }}>
              <Input label="Floor Number" type="number" placeholder="3" value={form.floor_number} onChange={set('floor_number')} />
              <Input label="Total Floors" type="number" placeholder="6" value={form.total_floors} onChange={set('total_floors')} />
              <Input label="Min Stay (months)" type="number" value={form.min_stay_months} onChange={set('min_stay_months')} />
            </div>
            <Input label="Available From" type="date" value={form.available_from} onChange={set('available_from')} style={{ marginBottom:18 }} />
            <div style={{ display:'flex', gap:24 }}>
              {[['furnished','Property is furnished']].map(([k,label]) => (
                <label key={k} style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer' }}>
                  <div onClick={() => setForm(p => ({ ...p, [k]:!p[k] }))}
                    style={{ width:44, height:24, borderRadius:12, background: form[k] ? 'var(--terracotta)' : 'var(--cream-dk)', position:'relative', cursor:'pointer', transition:'background 0.2s', flexShrink:0 }}>
                    <div style={{ width:18, height:18, background:'white', borderRadius:'50%', position:'absolute', top:3, left: form[k] ? 23 : 3, transition:'left 0.2s', boxShadow:'0 1px 4px rgba(0,0,0,0.2)' }} />
                  </div>
                  <span style={{ fontSize:'0.875rem', color:'var(--text)' }}>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* ── STEP 4: Amenities ── */}
        {step === 4 && (
          <div style={{ animation:'fadeUp 0.4s ease' }}>
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.4rem', fontWeight:700, color:'var(--earth)', marginBottom:8 }}>Amenities & Features</h2>
            <p style={{ color:'var(--text-muted)', fontSize:'0.9rem', marginBottom:24 }}>Select additional features. Utility details like water/elec will be discussed via chat.</p>
            <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
              {AMENITY_OPTIONS.map(a => {
                const active = form.amenities.includes(a);
                return (
                  <button key={a} type="button" onClick={() => toggleAmenity(a)}
                    style={{ padding:'8px 16px', borderRadius:20, border:'1.5px solid', cursor:'pointer', fontSize:'0.85rem', fontWeight:500, transition:'all 0.15s',
                      background: active ? 'var(--terracotta)' : 'white',
                      borderColor: active ? 'var(--terracotta)' : 'var(--border)',
                      color: active ? 'white' : 'var(--text-muted)',
                    }}>
                    {a}
                  </button>
                );
              })}
            </div>
            {form.amenities.length > 0 && (
              <div style={{ marginTop:20, padding:'12px 16px', background:'rgba(92,122,90,0.08)', borderRadius:10, fontSize:'0.82rem', color:'var(--sage)' }}>
                 {form.amenities.length} amenities selected
              </div>
            )}
          </div>
        )}

        {/* ── STEP 5: Review ── */}
        {step === 5 && (
          <div style={{ animation:'fadeUp 0.4s ease' }}>
            <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.4rem', fontWeight:700, color:'var(--earth)', marginBottom:24 }}>Review & Submit</h2>

            <div style={{ background:'rgba(212,168,83,0.1)', border:'1px solid rgba(212,168,83,0.3)', borderRadius:12, padding:'16px 20px', marginBottom:24, fontSize:'0.875rem', color:'#8a6a00', lineHeight:1.6 }}>
                <strong>What happens next:</strong> Your listing will be reviewed by our team within 24 hours. You'll receive an email once it's live!
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:24 }}>
              {[
                ['Title',         form.title],
                ['Type',          PROPERTY_TYPES.find(t => t.value === form.property_type)?.label || form.property_type],
                ['Neighborhood',  form.neighborhood],
                ['Rent',          form.rent_amount ? `KSh ${Number(form.rent_amount).toLocaleString()}/mo` : 'Not set'],
                ['Deposit',       form.deposit_amount ? `KSh ${Number(form.deposit_amount).toLocaleString()}` : 'Not set'],
                ['Bedrooms',      form.bedrooms === 0 ? 'Open plan' : form.bedrooms],
                ['Bathrooms',     form.bathrooms],
                ['Size',          form.size_sqm ? `${form.size_sqm}m²` : 'Not specified'],
                ['Media',         `${images.length} uploaded`],
                ['Amenities',     form.amenities.length > 0 ? form.amenities.slice(0,3).join(', ') + (form.amenities.length > 3 ? `…+${form.amenities.length-3}` : '') : 'None selected'],
              ].map(([k,v]) => (
                <div key={k} style={{ padding:'12px 16px', background:'var(--cream)', borderRadius:10, border:'1px solid var(--cream-dk)' }}>
                  <div style={{ fontSize:'0.7rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.06em', color:'var(--text-muted)', marginBottom:4 }}>{k}</div>
                  <div style={{ fontSize:'0.9rem', color:'var(--earth)', fontWeight:500 }}>{v || '—'}</div>
                </div>
              ))}
            </div>

          </div>
        )}

        {/* Navigation buttons */}
        <div style={{ display:'flex', justifyContent:'space-between', marginTop:36, paddingTop:24, borderTop:'1px solid var(--cream-dk)' }}>
          <button onClick={() => setStep(p => Math.max(0, p-1))} disabled={step === 0}
            style={{ display:'flex', alignItems:'center', gap:8, padding:'11px 22px', border:'1.5px solid var(--border)', borderRadius:10, background:'white', color: step===0 ? 'var(--cream-dk)' : 'var(--text-muted)', cursor: step===0 ? 'not-allowed' : 'pointer', fontWeight:600, fontSize:'0.9rem', transition:'all 0.2s' }}>
            <ChevronLeft size={16} /> Previous
          </button>

          {step < STEPS.length - 1 ? (
            <button onClick={nextStep}
              style={{ display:'flex', alignItems:'center', gap:8, padding:'11px 22px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:10, fontWeight:700, cursor:'pointer', fontSize:'0.9rem', transition:'all 0.2s' }}
              onMouseEnter={(e) => e.currentTarget.style.background='var(--terracotta-lt)'}
              onMouseLeave={(e) => e.currentTarget.style.background='var(--terracotta)'}>
              Next <ChevronRight size={16} />
            </button>
          ) : (
            <Button size="lg" loading={createMutation.isPending} onClick={() => createMutation.mutate()}>
                Submit for Review
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
