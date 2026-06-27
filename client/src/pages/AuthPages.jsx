import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Input, Button, Tabs } from '../components/ui';
import toast from 'react-hot-toast';

// ── LOGIN ─────────────────────────────────────────────
export function LoginPage() {
  const { login, googleLogin } = useAuth();
  const navigate  = useNavigate();
  const [phone,    setPhone]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [errors,   setErrors]   = useState({});
  const googleButtonInitialized = useRef(false);
  const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

  const handleGoogleResponse = useCallback(async (response) => {
    if (!response?.credential) {
      return toast.error('Google sign-in failed');
    }
    setLoading(true);
    try {
      const user = await googleLogin(response.credential);
      toast.success(`Welcome back, ${user.full_name.split(' ')[0]}!`);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Google login failed');
    } finally {
      setLoading(false);
    }
  }, [googleLogin, navigate]);

  useEffect(() => {
    const initializeGoogleButton = () => {
      if (googleButtonInitialized.current) return;
      if (!GOOGLE_CLIENT_ID || !window.google?.accounts?.id) return;
      googleButtonInitialized.current = true;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleResponse,
        ux_mode: 'popup',
        cancel_on_tap_outside: true,
      });

      window.google.accounts.id.renderButton(
        document.getElementById('google-signin-login'),
        { theme: 'outline', size: 'large', width: 300, text: 'signin_with' }
      );
    };

    const interval = setInterval(initializeGoogleButton, 200);
    initializeGoogleButton();
    return () => clearInterval(interval);
  }, [GOOGLE_CLIENT_ID, handleGoogleResponse]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = {};
    if (!phone)    err.phone    = 'Phone number required';
    if (!password) err.password = 'Password required';
    if (Object.keys(err).length) { setErrors(err); return; }
    setLoading(true);
    try {
      const user = await login(phone, password);
      toast.success(`Welcome back, ${user.full_name.split(' ')[0]}!`);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page" style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--cream)', padding:24 }}>
      <div style={{ width:'100%', maxWidth:460 }}>
        {/* Header */}
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <Link to="/" style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'var(--earth)' }}>
            Nyumb<span style={{ color:'var(--terracotta)' }}>a</span>
          </Link>
          <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.7rem', fontWeight:900, color:'var(--earth)', marginTop:24, marginBottom:8 }}>Welcome back</h1>
          <p style={{ color:'var(--text-muted)' }}>Sign in to your Nyumba account</p>
        </div>

        <div style={{ background:'white', borderRadius:20, padding:36, boxShadow:'0 4px 32px rgba(26,18,8,0.08)' }}>
          <form onSubmit={handleSubmit}>
            <Input label="Phone Number" type="tel" placeholder="+254 7XX XXX XXX"
              value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone}
              style={{ marginBottom:16 }} />
            <Input label="Password" type="password" placeholder="Enter your password"
              value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password}
              style={{ marginBottom:24 }} />
            <Button type="submit" fullWidth size="lg" loading={loading}>
              Sign In Securely
            </Button>
          </form>

          <div style={{ display:'flex', alignItems:'center', gap:12, margin:'24px 0', color:'var(--text-muted)', fontSize:'0.8rem' }}>
            <div style={{ flex:1, height:1, background:'var(--cream-dk)' }} />or<div style={{ flex:1, height:1, background:'var(--cream-dk)' }} />
          </div>

          <div id="google-signin-login" style={{ width:'100%', marginBottom:16 }} />

          <p style={{ textAlign:'center', fontSize:'0.875rem', color:'var(--text-muted)' }}>
            Don't have an account? <Link to="/register" style={{ color:'var(--terracotta)', fontWeight:600 }}>Create one free</Link>
          </p>
          <p style={{ textAlign:'center', fontSize:'0.82rem', color:'var(--text-muted)', marginTop:8 }}>
            <Link to="/forgot-password" style={{ color:'var(--text-muted)', textDecoration:'underline' }}>Forgot password?</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

// ── REGISTER ─────────────────────────────────────────
export function RegisterPage() {
  const { register, googleLogin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultRole = searchParams.get('role') === 'landlord' ? 'landlord' : 'tenant';
  const [role, setRole] = useState(defaultRole);
  const googleButtonInitialized = useRef(false);
  const roleRef = useRef(defaultRole);
  const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  const handleGoogleResponse = useCallback(async (response) => {
    if (!response?.credential) {
      return toast.error('Google sign-in failed');
    }
    setLoading(true);
    try {
      const user = await googleLogin(response.credential, roleRef.current);
      toast.success(`Welcome back, ${user.full_name.split(' ')[0]}!`);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Google login failed');
    } finally {
      setLoading(false);
    }
  }, [googleLogin, navigate]);

  useEffect(() => {
    const initializeGoogleButton = () => {
      if (googleButtonInitialized.current) return;
      if (!GOOGLE_CLIENT_ID || !window.google?.accounts?.id) return;
      googleButtonInitialized.current = true;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleResponse,
        ux_mode: 'popup',
        cancel_on_tap_outside: true,
      });

      window.google.accounts.id.renderButton(
        document.getElementById('google-signin-register'),
        { theme: 'outline', size: 'large', width: 300, text: 'signup_with' }
      );
    };

    const interval = setInterval(initializeGoogleButton, 200);
    initializeGoogleButton();
    return () => clearInterval(interval);
  }, [GOOGLE_CLIENT_ID, handleGoogleResponse]);

  const [form,      setForm]     = useState({ firstName:'', lastName:'', phone:'', email:'', password:'', nationalId:'', businessName:'' });
  const [loading,   setLoading]  = useState(false);
  const [otpStep,   setOtpStep]  = useState(false);
  const [otp,       setOtp]      = useState('');
  const [otpLoading,setOtpLoading]=useState(false);
  const [errors,    setErrors]   = useState({});

  const set = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }));

  const validate = () => {
    const err = {};
    if (!form.firstName.trim()) err.firstName = 'Required';
    if (!form.lastName.trim())  err.lastName  = 'Required';
    if (!form.phone.match(/^\+?[0-9]{10,15}$/)) err.phone = 'Valid phone required';
    if (form.email && !form.email.includes('@')) err.email = 'Valid email required';
    if (!form.password || form.password.length < 8) err.password = 'Min 8 characters';
    return err;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (Object.keys(err).length) { setErrors(err); return; }
    setLoading(true);
    try {
      await register({
        phone:     form.phone,
        full_name: `${form.firstName.trim()} ${form.lastName.trim()}`,
        email:     form.email || undefined,
        password:  form.password,
        role,
      });
      setOtpStep(true);
      toast.success('Account created! Check your email for OTP.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleOTP = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) { toast.error('Enter the 6-digit code'); return; }
    setOtpLoading(true);
    try {
      const { authAPI } = await import('../services/api');
      await authAPI.verifyOTP({ email: form.email, code: otp, purpose: 'email_verification' });
      toast.success('Phone verified!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid code');
    } finally {
      setOtpLoading(false);
    }
  };

  if (otpStep) return (
    <div className="page" style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--cream)', padding:24 }}>
      <div style={{ width:'100%', maxWidth:420 }}>
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <div style={{ fontSize:'3rem', marginBottom:12 }}></div>
          <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.7rem', fontWeight:900, color:'var(--earth)', marginBottom:8 }}>Verify Your Phone</h1>
          <p style={{ color:'var(--text-muted)' }}>A 6-digit code was sent to <strong>{form.email || form.phone}</strong></p>
        </div>
        <div style={{ background:'white', borderRadius:20, padding:36, boxShadow:'0 4px 32px rgba(26,18,8,0.08)' }}>
          <form onSubmit={handleOTP}>
            <input
              type="text" inputMode="numeric" maxLength={6} placeholder="000000"
              value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/,'').substring(0,6))}
              style={{ width:'100%', padding:'16px', border:'1.5px solid var(--cream-dk)', borderRadius:12, fontSize:'2rem', fontWeight:700, textAlign:'center', letterSpacing:'0.3em', outline:'none', fontFamily:'inherit', marginBottom:20 }}
              autoFocus
            />
            <Button type="submit" fullWidth size="lg" loading={otpLoading}>Verify & Continue →</Button>
          </form>
          <p style={{ textAlign:'center', fontSize:'0.82rem', color:'var(--text-muted)', marginTop:16 }}>
            Didn't receive it?{' '}
            <button onClick={async () => { const { authAPI } = await import('../services/api'); await authAPI.resendOTP({ email: form.email }); toast.success('OTP resent!'); }}
              style={{ color:'var(--terracotta)', fontWeight:600, background:'none', border:'none', cursor:'pointer' }}>
              Resend OTP
            </button>
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="page" style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--cream)', padding:24 }}>
      <div style={{ width:'100%', maxWidth:520 }}>
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <Link to="/" style={{ fontFamily:"'Playfair Display',serif", fontSize:'2rem', fontWeight:900, color:'var(--earth)' }}>
            Nyumb<span style={{ color:'var(--terracotta)' }}>a</span>
          </Link>
          <h1 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.7rem', fontWeight:900, color:'var(--earth)', marginTop:24, marginBottom:8 }}>Create your account</h1>
          <p style={{ color:'var(--text-muted)' }}>Join thousands of Kenyans finding homes</p>
        </div>

        <div style={{ background:'white', borderRadius:20, padding:36, boxShadow:'0 4px 32px rgba(26,18,8,0.08)' }}>
          {/* Role selector */}
          <div style={{ display:'flex', gap:4, background:'var(--cream)', padding:4, borderRadius:11, marginBottom:28 }}>
            {[['tenant','I\'m a Tenant'],['landlord','I\'m a Landlord']].map(([r, label]) => (
              <button key={r} onClick={() => setRole(r)}
                style={{ flex:1, padding:'10px', borderRadius:8, border:'none', cursor:'pointer', fontFamily:'inherit', fontSize:'0.875rem', fontWeight:600, transition:'all 0.2s',
                  background: role===r ? 'white' : 'transparent',
                  color:      role===r ? 'var(--terracotta)' : 'var(--text-muted)',
                  boxShadow:  role===r ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
                }}>
                {label}
              </button>
            ))}
          </div>

          <div id="google-signin-register" style={{ width:'100%', marginBottom:18 }} />
          <p style={{ textAlign:'center', color:'var(--text-muted)', fontSize:'0.9rem', marginTop:-12, marginBottom:18 }}>
            Or create your account with Google
          </p>

          <form onSubmit={handleSubmit}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:14 }}>
              <Input label="First Name" placeholder="e.g. Amina" value={form.firstName} onChange={set('firstName')} error={errors.firstName} />
              <Input label="Last Name"  placeholder="e.g. Wanjiku" value={form.lastName}  onChange={set('lastName')}  error={errors.lastName} />
            </div>
            <Input label="Phone Number" type="tel" placeholder="+254 7XX XXX XXX" value={form.phone} onChange={set('phone')} error={errors.phone} style={{ marginBottom:14 }} />
            <Input label="Email Address (optional)" type="email" placeholder="your@email.com" value={form.email} onChange={set('email')} error={errors.email} hint="For agreement notifications and KYC updates" style={{ marginBottom:14 }} />
            <Input label="Password" type="password" placeholder="Min. 8 characters" value={form.password} onChange={set('password')} error={errors.password} style={{ marginBottom:24 }} />

            <Button type="submit" fullWidth size="lg" loading={loading}>
              Create My Account →
            </Button>
          </form>

          <p style={{ textAlign:'center', fontSize:'0.78rem', color:'var(--text-muted)', marginTop:16, lineHeight:1.5 }}>
            By registering you agree to our <Link to="/terms" style={{ color:'var(--terracotta)' }}>Terms</Link> and <Link to="/privacy" style={{ color:'var(--terracotta)' }}>Privacy Policy</Link>
          </p>
          <p style={{ textAlign:'center', fontSize:'0.875rem', color:'var(--text-muted)', marginTop:12 }}>
            Already have an account? <Link to="/login" style={{ color:'var(--terracotta)', fontWeight:600 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
