import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { FileText, PenLine, X, Eye, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { agreementsAPI, messagesAPI } from '../services/api'; // Import useEffect
import { useAuth } from '../context/AuthContext';
import { Modal, Button, Input, Textarea, Select } from '../components/ui';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

const STATUS_CONFIG = {
  draft:         { label:'Draft',          color:'var(--text-muted)',   bg:'rgba(122,104,85,0.1)',  icon:<Clock size={14}/> },
  sent:          { label:'Awaiting Review',color:'#b8860b',             bg:'rgba(212,168,83,0.15)', icon:<Eye size={14}/> },
  viewed:        { label:'Viewed',         color:'var(--sky)',          bg:'rgba(74,127,165,0.12)', icon:<Eye size={14}/> },
  signed_tenant: { label:'Tenant Signed',  color:'var(--sage)',         bg:'rgba(92,122,90,0.12)',  icon:<PenLine size={14}/> },
  signed_both:   { label:'Fully Signed', color:'white',              bg:'var(--sage)',            icon:<CheckCircle size={14}/> },
  rejected:      { label:'Rejected',       color:'#c0392b',            bg:'rgba(192,57,43,0.1)',    icon:<X size={14}/> },
  expired:       { label:'Expired',        color:'var(--text-muted)',   bg:'rgba(122,104,85,0.1)',  icon:<AlertCircle size={14}/> },
};

// ── LIST PAGE ─────────────────────────────────────────
export function AgreementsListPage() {
  const { user, isLandlord, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [createModal, setCreateModal] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);

  const { data, isLoading } = useQuery({
    queryKey: ['agreements'],
    queryFn: () => agreementsAPI.list(),
    select: (res) => res.data.data.agreements,
  });

  const agreements = data || [];

  return (
    <div className="page">
      <div style={{ background:'var(--earth)', padding:'48px 80px 56px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end', flexWrap:'wrap', gap:16 }}>
          <div>
            <div className="eyebrow" style={{ color:'var(--gold)' }}>Agreements</div>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'2.2rem', fontWeight:900, color:'white' }}>
              Tenancy Agreements
            </h1>
            <p style={{ color:'rgba(245,236,215,0.65)', marginTop:8 }}>
              Create, review, and digitally sign your tenancy agreements
            </p>
          </div>
          {isLandlord && (
            <button onClick={() => setCreateModal(true)}
              style={{ display:'flex', alignItems:'center', gap:8, padding:'11px 22px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:10, fontWeight:700, cursor:'pointer', fontSize:'0.9rem' }}>
              <FileText size={16} /> New Agreement
            </button>
          )}
        </div>
      </div>

      <div style={{ padding:'40px 80px' }}>
        {isLoading ? (
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            {[1,2,3].map(i => <div key={i} style={{ height:120, background:'var(--cream)', borderRadius:14 }} />)}
          </div>
        ) : agreements.length === 0 ? (
          <div className="empty-state" style={{ marginTop:60 }}>
            <div className="icon"></div>
            <h3>No agreements yet</h3>
            <p>{isLandlord ? 'Create a tenancy agreement after discussing terms with a tenant.' : 'Agreements will appear here once a landlord sends one for your review.'}</p>
            {isLandlord && (
              <button onClick={() => setCreateModal(true)}
                style={{ marginTop:20, padding:'10px 24px', background:'var(--terracotta)', color:'white', border:'none', borderRadius:9, fontWeight:600, cursor:'pointer' }}>
                Create First Agreement
              </button>
            )}
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            {agreements.map((ag) => {
              const cfg = STATUS_CONFIG[ag.status] || STATUS_CONFIG.draft;
              const isMyAgreement = user?.id === ag.tenant_id;
              const otherParty = isMyAgreement ? ag.landlord_name : ag.tenant_name;
              return (
                <div key={ag.id}
                  onClick={() => navigate(`/dashboard/agreements/${ag.id}`)}
                  style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:16, padding:'24px 28px', cursor:'pointer', transition:'all 0.25s', display:'flex', gap:20, alignItems:'center' }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 8px 32px rgba(26,18,8,0.1)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--cream-dk)'; e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='none'; }}
                >
                  <div style={{ width:52, height:52, borderRadius:13, background:'rgba(196,85,42,0.08)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    <FileText size={22} color="var(--terracotta)" />
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', fontSize:'1.05rem', marginBottom:4 }}>{ag.title}</div>
                    <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', display:'flex', gap:16, flexWrap:'wrap' }}>
                      <span>{ag.property_title} — {ag.neighborhood}</span>
                      <span>{isMyAgreement ? `Landlord: ${otherParty}` : `Tenant: ${otherParty}`}</span>
                      <span>Starts {ag.start_date ? format(new Date(ag.start_date), 'dd MMM yyyy') : 'TBD'}</span>
                      <span>KSh {Number(ag.rent_amount).toLocaleString()}/mo</span>
                    </div>
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:8, flexShrink:0 }}>
                    <span style={{ display:'inline-flex', alignItems:'center', gap:5, padding:'5px 12px', borderRadius:20, fontSize:'0.75rem', fontWeight:700, background:cfg.bg, color:cfg.color }}>
                      {cfg.icon} {cfg.label}
                    </span>
                    <span style={{ fontSize:'0.72rem', color:'var(--text-muted)' }}>
                      {format(new Date(ag.created_at), 'dd MMM yyyy')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Modal */}
      {createModal && <CreateAgreementModal onClose={() => setCreateModal(false)} />}
    </div>
  );
}

// ── CREATE MODAL ──────────────────────────────────────
function CreateAgreementModal({ onClose, prefillPropertyId, prefillTenantId }) {
  const queryClient = useQueryClient();
  const navigate    = useNavigate();

  // Load landlord's conversations to pick property+tenant
  const { data: convData } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => messagesAPI.conversations(),
    select: (res) => res.data.data.conversations,
  });
  const conversations = convData || [];

  const [selectedConv, setSelectedConv] = useState(prefillPropertyId ? null : '');
  const [form, setForm] = useState({
    title: '', terms: DEFAULT_TERMS,
    rent_amount: '', deposit_amount: '',
    start_date: '', end_date: '', duration_months: 12,
    property_id: prefillPropertyId || '',
    tenant_id: prefillTenantId || '',
    conversation_id: '',
  });

  const set = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));

  const handleConvSelect = (e) => {
    const conv = conversations.find(c => c.id === e.target.value);
    if (conv) {
      setSelectedConv(e.target.value);
      setForm(p => ({
        ...p,
        conversation_id: conv.id,
        property_id: conv.property_id,
        tenant_id: conv.tenant_id,
        title: `Tenancy Agreement — ${conv.property_title}`,
        rent_amount: conv.rent_amount,
      }));
    }
  };

  const mutation = useMutation({
    mutationFn: () => agreementsAPI.create(form),
    onSuccess: ({ data }) => {
      queryClient.invalidateQueries(['agreements']);
      onClose();
      toast.success('Agreement sent to tenant for review!');
      navigate(`/dashboard/agreements/${data.data.agreement.id}`);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to create agreement'),
  });

  return (
    <Modal open onClose={onClose} title="New Tenancy Agreement" subtitle="Create Agreement" size="lg">
      {/* Pick from conversation */}
      {conversations.length > 0 && (
        <div style={{ marginBottom:20 }}>
          <Select label="Select Conversation (auto-fill property + tenant)"
            value={selectedConv} onChange={handleConvSelect}>
            <option value="">Choose a conversation…</option>
            {conversations.map(c => (
              <option key={c.id} value={c.id}>
                {c.tenant_name} — {c.property_title}
              </option>
            ))}
          </Select>
        </div>
      )}

      <Input label="Agreement Title" placeholder="e.g. Tenancy Agreement — 2BR Westlands"
        value={form.title} onChange={set('title')} style={{ marginBottom:14 }} />

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:14 }}>
        <Input label="Monthly Rent (KSh)" type="number" placeholder="e.g. 25000"
          value={form.rent_amount} onChange={set('rent_amount')} />
        <Input label="Security Deposit (KSh)" type="number" placeholder="e.g. 25000"
          value={form.deposit_amount} onChange={set('deposit_amount')} />
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:14, marginBottom:20 }}>
        <Input label="Start Date" type="date" value={form.start_date} onChange={set('start_date')} />
        <Input label="End Date (optional)" type="date" value={form.end_date} onChange={set('end_date')} />
        <Input label="Duration (months)" type="number" value={form.duration_months} onChange={set('duration_months')} />
      </div>

      <Textarea label="Tenancy Terms & Conditions" rows={10} value={form.terms} onChange={set('terms')}
        hint="Both parties will be able to read these terms before signing." style={{ marginBottom:24 }} />

      <Button fullWidth size="lg" loading={mutation.isPending}
        onClick={() => { if (!form.title || !form.rent_amount || !form.start_date || !form.tenant_id) { toast.error('Fill in all required fields'); return; } mutation.mutate(); }}>
        Send Agreement to Tenant
      </Button>
    </Modal>
  );
}

// ── DETAIL/SIGN PAGE ──────────────────────────────────
export function AgreementDetailPage() {
  const { id } = useParams();
  const { user, isLandlord } = useAuth();
  const queryClient = useQueryClient();
  const navigate    = useNavigate();

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login'); // Redirect to login if not authenticated
    }
  }, [isLoggedIn, navigate]);

  const [signModal,   setSignModal]   = useState(false);
  const [rejectModal, setRejectModal] = useState(false);
  const [signature,   setSignature]   = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['agreement', id],
    queryFn: () => agreementsAPI.get(id),
    select: (res) => res.data.data.agreement,
  });

  const signMutation = useMutation({
    mutationFn: () => agreementsAPI.sign(id, { signature }),
    onSuccess: ({ data: res }) => {
      queryClient.invalidateQueries(['agreement', id]);
      queryClient.invalidateQueries(['agreements']);
      setSignModal(false);
      toast.success(res.data.status === 'signed_both' ? 'Agreement fully signed!' : 'Signed! Waiting for the other party.');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to sign'),
  });

  const rejectMutation = useMutation({
    mutationFn: () => agreementsAPI.reject(id, { reason: rejectReason }),
    onSuccess: () => {
      queryClient.invalidateQueries(['agreement', id]);
      setRejectModal(false);
      toast.success('Agreement rejected');
      navigate('/dashboard/agreements');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  if (isLoading) return (
    <div className="page" style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'60vh' }}>
      <div className="spinner" style={{ width:36, height:36, color:'var(--terracotta)' }} />
    </div>
  );

  if (!data) return <div className="page empty-state"><div className="icon"></div><h3>Agreement not found</h3></div>;

  const ag = data;
  const isTenant   = user?.id === ag.tenant_id;
  const isLandlordP = user?.id === ag.landlord_id;
  const cfg = STATUS_CONFIG[ag.status] || STATUS_CONFIG.draft;

  const canSign = (
    ['sent','viewed','signed_tenant'].includes(ag.status) &&
    ((isTenant && !ag.tenant_signed_at) || (isLandlordP && !ag.landlord_signed_at))
  );
  const canReject = ['sent','viewed','signed_tenant'].includes(ag.status);

  return (
    <div className="page">
      {/* Header */}
      <div style={{ background:'var(--earth)', padding:'40px 80px 48px' }}>
        <button onClick={() => navigate('/dashboard/agreements')}
          style={{ display:'flex', alignItems:'center', gap:6, color:'rgba(245,236,215,0.6)', background:'none', border:'none', cursor:'pointer', fontSize:'0.875rem', marginBottom:20 }}>
          ← Back to agreements
        </button>
        <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:24, flexWrap:'wrap' }}>
          <div>
            <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.9rem', fontWeight:900, color:'white', marginBottom:10 }}>
              {ag.title}
            </h1>
            <div style={{ display:'flex', gap:12, flexWrap:'wrap', alignItems:'center' }}>
              <span style={{ display:'inline-flex', alignItems:'center', gap:5, padding:'5px 14px', borderRadius:20, fontSize:'0.8rem', fontWeight:700, background:cfg.bg, color:cfg.color }}>
                {cfg.icon} {cfg.label}
              </span>
              <span style={{ fontSize:'0.8rem', color:'rgba(245,236,215,0.6)' }}>
                Created {format(new Date(ag.created_at), 'dd MMM yyyy')}
              </span>
            </div>
          </div>
          <div style={{ display:'flex', gap:10 }}>
            {canSign && (
              <button onClick={() => setSignModal(true)}
                style={{ display:'flex', alignItems:'center', gap:8, padding:'11px 22px', background:'var(--sage)', color:'white', border:'none', borderRadius:10, fontWeight:700, cursor:'pointer', fontSize:'0.9rem' }}>
                <PenLine size={16} /> Sign Agreement
              </button>
            )}
            {canReject && (
              <button onClick={() => setRejectModal(true)}
                style={{ padding:'11px 18px', background:'rgba(192,57,43,0.2)', color:'#ff9f9f', border:'1px solid rgba(192,57,43,0.3)', borderRadius:10, fontWeight:600, cursor:'pointer', fontSize:'0.875rem' }}>
                Reject
              </button>
            )}
          </div>
        </div>
      </div>

      <div style={{ maxWidth:900, margin:'0 auto', padding:'40px 80px' }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:32, alignItems:'start' }}>

          {/* Terms */}
          <div>
            <div style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:16, overflow:'hidden', marginBottom:24 }}>
              <div style={{ padding:'20px 28px', borderBottom:'1px solid var(--cream-dk)', background:'var(--cream)' }}>
                <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.1rem', fontWeight:700, color:'var(--earth)' }}>Terms & Conditions</h2>
              </div>
              <div style={{ padding:'28px', fontSize:'0.9rem', lineHeight:1.9, color:'var(--text)', whiteSpace:'pre-wrap', fontFamily:'Georgia, serif' }}>
                {ag.terms}
              </div>
            </div>

            {/* Signature section */}
            <div style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:16, overflow:'hidden' }}>
              <div style={{ padding:'20px 28px', borderBottom:'1px solid var(--cream-dk)', background:'var(--cream)' }}>
                <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.1rem', fontWeight:700, color:'var(--earth)' }}>Signatures</h2>
              </div>
              <div style={{ padding:'24px 28px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:24 }}>
                {[
                  { label:'Landlord', name:ag.landlord_name, signed_at:ag.landlord_signed_at, sig:ag.landlord_signature },
                  { label:'Tenant',   name:ag.tenant_name,   signed_at:ag.tenant_signed_at,   sig:ag.tenant_signature },
                ].map((party) => (
                  <div key={party.label} style={{ padding:'20px', border:`2px solid ${party.signed_at ? 'var(--sage)' : 'var(--cream-dk)'}`, borderRadius:12 }}>
                    <div style={{ fontSize:'0.72rem', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', color:'var(--text-muted)', marginBottom:8 }}>{party.label}</div>
                    <div style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'var(--earth)', marginBottom:6 }}>{party.name}</div>
                    {party.signed_at ? (
                      <div>
                        <div style={{ fontFamily:'Dancing Script, cursive', fontSize:'1.4rem', color:'var(--terracotta)', marginBottom:4, borderBottom:'1px solid var(--cream-dk)', paddingBottom:6 }}>
                          {party.sig}
                        </div>
                        <div style={{ fontSize:'0.72rem', color:'var(--sage)', fontWeight:600 }}>
                          Signed {format(new Date(party.signed_at), 'dd MMM yyyy, HH:mm')}
                        </div>
                      </div>
                    ) : (
                      <div style={{ height:48, borderBottom:'1px dashed var(--cream-dk)', display:'flex', alignItems:'flex-end', paddingBottom:6 }}>
                        <span style={{ fontSize:'0.78rem', color:'var(--text-muted)' }}>Awaiting signature…</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar summary */}
          <div style={{ position:'sticky', top:90 }}>
            <div style={{ background:'white', border:'1px solid var(--cream-dk)', borderRadius:16, overflow:'hidden', marginBottom:16 }}>
              <div style={{ padding:'16px 20px', background:'var(--earth)' }}>
                <div style={{ fontFamily:"'Playfair Display',serif", fontWeight:700, color:'white', fontSize:'1rem' }}>Agreement Summary</div>
              </div>
              <div style={{ padding:'20px' }}>
                {[
                  ['Property',   ag.property_title],
                  ['Address',    ag.address],
                  ['Tenant',     ag.tenant_name],
                  ['Landlord',   ag.landlord_name],
                  ['Monthly Rent', `KSh ${Number(ag.rent_amount).toLocaleString()}`],
                  ['Deposit',    ag.deposit_amount ? `KSh ${Number(ag.deposit_amount).toLocaleString()}` : 'N/A'],
                  ['Start Date', ag.start_date ? format(new Date(ag.start_date), 'dd MMM yyyy') : 'TBD'],
                  ['Duration',   ag.duration_months ? `${ag.duration_months} months` : 'Open ended'],
                  ['Expires',    ag.expires_at ? format(new Date(ag.expires_at), 'dd MMM yyyy') : 'N/A'],
                ].map(([k,v]) => (
                  <div key={k} style={{ display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:'1px solid var(--cream-dk)', fontSize:'0.82rem' }}>
                    <span style={{ color:'var(--text-muted)' }}>{k}</span>
                    <span style={{ color:'var(--earth)', fontWeight:500, textAlign:'right', maxWidth:'60%' }}>{v || 'N/A'}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Link to property */}
            <Link to={`/property/${ag.property_id}`}
              style={{ display:'block', padding:'12px 16px', background:'var(--cream)', border:'1px solid var(--cream-dk)', borderRadius:10, fontSize:'0.875rem', color:'var(--text)', textDecoration:'none', textAlign:'center', fontWeight:600, transition:'all 0.2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.background='var(--earth)'; e.currentTarget.style.color='white'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background='var(--cream)'; e.currentTarget.style.color='var(--text)'; }}>
              View Property Listing →
            </Link>
          </div>
        </div>
      </div>

      {/* Sign Modal */}
      <Modal open={signModal} onClose={() => setSignModal(false)} title="Sign Agreement" subtitle="Digital Signature">
          <div style={{ background:'rgba(92,122,90,0.08)', border:'1px solid rgba(92,122,90,0.2)', borderRadius:10, padding:'14px 16px', marginBottom:20, fontSize:'0.85rem', color:'var(--sage)', lineHeight:1.6 }}>
          By typing your full legal name below, you confirm that you have read and agree to all terms in this tenancy agreement. This constitutes a legally binding digital signature.
        </div>
        <Input
          label={`Type your full legal name as signature`}
          placeholder={user?.full_name}
          value={signature}
          onChange={(e) => setSignature(e.target.value)}
          style={{ marginBottom:20 }}
        />
        {signature && (
          <div style={{ padding:'16px 20px', background:'var(--cream)', borderRadius:10, marginBottom:20, textAlign:'center' }}>
            <div style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Your signature will appear as:</div>
            <div style={{ fontFamily:'Georgia, serif', fontSize:'1.6rem', color:'var(--terracotta)', borderBottom:'2px solid var(--terracotta)', paddingBottom:8, display:'inline-block', minWidth:200 }}>
              {signature}
            </div>
          </div>
        )}
        <Button fullWidth size="lg" variant="sage" loading={signMutation.isPending}
          onClick={() => { if (!signature.trim()) { toast.error('Enter your full name to sign'); return; } signMutation.mutate(); }}>
          Sign Agreement
        </Button>
      </Modal>

      {/* Reject Modal */}
      <Modal open={rejectModal} onClose={() => setRejectModal(false)} title="Reject Agreement" subtitle="State Your Reason">
        <p style={{ color:'var(--text-muted)', marginBottom:20, lineHeight:1.6 }}>Please explain why you're rejecting this agreement. The other party will be notified.</p>
        <Textarea label="Reason for rejection" rows={4} placeholder="e.g. Rent amount differs from what we discussed, clause 3 needs revision…"
          value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} style={{ marginBottom:20 }} />
        <Button fullWidth variant="danger" loading={rejectMutation.isPending}
          onClick={() => { if (!rejectReason.trim()) { toast.error('Reason required'); return; } rejectMutation.mutate(); }}>
          Reject Agreement
        </Button>
      </Modal>
    </div>
  );
}

// ── DEFAULT TERMS TEMPLATE ────────────────────────────
const DEFAULT_TERMS = `RESIDENTIAL TENANCY AGREEMENT

This agreement is entered into between the Landlord and Tenant named above, for the property described herein.

1. TERM
The tenancy shall commence on the Start Date specified and continue for the duration stated, unless terminated earlier in accordance with this agreement.

2. RENT
The Tenant agrees to pay the monthly rent specified, due on or before the 1st day of each calendar month. Rent shall be paid via agreed method.

3. SECURITY DEPOSIT
The Tenant shall pay the security deposit specified upon signing. This deposit will be held and returned within 30 days of vacating, less any deductions for damages beyond normal wear and tear.

4. USE OF PROPERTY
The Tenant agrees to:
- Use the property solely as a private residential dwelling
- Keep the property clean and in good condition
- Not sublet the property without written consent from the Landlord
- Not conduct any illegal activities on the premises

5. UTILITIES
Unless otherwise stated, the Tenant is responsible for payment of all utility bills including electricity, water, and refuse collection.

6. MAINTENANCE & REPAIRS
The Tenant shall notify the Landlord promptly of any repairs needed. The Landlord shall be responsible for structural repairs. The Tenant is responsible for minor maintenance.

7. ENTRY BY LANDLORD
The Landlord may enter the property with 24 hours' notice for inspection or repairs, except in emergencies.

8. TERMINATION
Either party may terminate this agreement by giving one month's written notice. Early termination without notice may result in forfeiture of the security deposit.

9. GOVERNING LAW
This agreement shall be governed by the laws of Kenya.

Both parties confirm they have read, understood, and agreed to the above terms.`;
