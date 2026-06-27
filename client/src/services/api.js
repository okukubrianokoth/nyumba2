import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach token ──
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nyumba_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Response interceptor: handle 401 / refresh ──
let isRefreshing = false;
let failedQueue  = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((p) => error ? p.reject(error) : p.resolve(token));
  failedQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && error.response?.data?.code === 'TOKEN_EXPIRED' && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }
      original._retry = true;
      isRefreshing = true;
      const refreshToken = localStorage.getItem('nyumba_refresh');
      try {
        const { data } = await axios.post('/api/auth/refresh', { refreshToken });
        const newToken = data.data.tokens.accessToken;
        localStorage.setItem('nyumba_token',   newToken);
        localStorage.setItem('nyumba_refresh', data.data.tokens.refreshToken);
        api.defaults.headers.common.Authorization = `Bearer ${newToken}`;
        processQueue(null, newToken);
        return api(original);
      } catch (err) {
        processQueue(err, null);
        localStorage.removeItem('nyumba_token');
        localStorage.removeItem('nyumba_refresh');
        localStorage.removeItem('nyumba_user');
        window.location.href = '/login';
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// ── Named helpers ──────────────────────────────────────
export const authAPI = {
  register:   (data) => api.post('/auth/register', data),
  login:      (data) => api.post('/auth/login', data),
  googleLogin:(data) => api.post('/auth/google', data),
  logout:     (data) => api.post('/auth/logout', data),
  verifyOTP:  (data) => api.post('/auth/verify-otp', data),
  resendOTP:  (data) => api.post('/auth/resend-otp', data),
  me:         ()     => api.get('/auth/me'),
  uploadKYC:  (form) => api.post('/auth/kyc', form, { headers:{ 'Content-Type':'multipart/form-data' }}),
  scanKYC:    (form) => api.post('/auth/kyc/scan', form, { headers:{ 'Content-Type':'multipart/form-data' }}),
  changePass: (data) => api.put('/auth/password', data),
};

export const propertiesAPI = {
  list:          (params) => api.get('/properties', { params }),
  get:           (id)     => api.get(`/properties/${id}`),
  create:        (data)   => api.post('/properties', data),
  update:        (id,data)=> api.put(`/properties/${id}`, data),
  remove:        (id)     => api.delete(`/properties/${id}`),
  toggleSave:    (id)     => api.post(`/properties/${id}/save`),
  getSaved:      ()       => api.get('/properties/saved'),
  mine:          ()       => api.get('/properties/mine'),
  flag:          (id,data)=> api.post(`/properties/${id}/flag`, data),
  review:        (id,data)=> api.post(`/properties/${id}/review`, data),
  neighborhoods: ()       => api.get('/properties/neighborhoods'),
  uploadImages:  (id,form)=> api.post(`/properties/${id}/images`, form, { headers:{ 'Content-Type':'multipart/form-data' }}),
};

export const messagesAPI = {
  conversations:  ()       => api.get('/messages/conversations'),
  getMessages:    (id)     => api.get(`/messages/conversations/${id}`),
  start:          (data)   => api.post('/messages/start', data),
  send:           (id,data)=> api.post(`/messages/conversations/${id}/send`, data),
  requestViewing: (data)   => api.post('/messages/viewing', data),
  updateViewing:  (id,data)=> api.put(`/messages/viewing/${id}`, data),
};

export const agreementsAPI = {
  list:   ()       => api.get('/agreements'),
  get:    (id)     => api.get(`/agreements/${id}`),
  create: (data)   => api.post('/agreements', data),
  update: (id,data)=> api.put(`/agreements/${id}`, data),
  sign:   (id,data)=> api.post(`/agreements/${id}/sign`, data),
  reject: (id,data)=> api.post(`/agreements/${id}/reject`, data),
};

export const usersAPI = {
  getProfile:   (id)   => api.get(`/users/${id}`),
  updateProfile:(data) => api.put('/users/me', data),
  uploadAvatar: (form) => api.post('/users/me/avatar', form, { headers:{ 'Content-Type':'multipart/form-data' }}),
  dashboard:    ()     => api.get('/users/me/dashboard'),
};

export const notificationsAPI = {
  list:    () => api.get('/notifications'),
  markRead:() => api.post('/notifications/read'),
};

export const adminAPI = {
  dashboard:       () => api.get('/admin/dashboard'),
  users:          (p) => api.get('/admin/users', { params:p }),
  pendingKYC:      () => api.get('/admin/kyc/pending'),
  reviewKYC:    (id,d) => api.post(`/admin/kyc/${id}`, d),
  pendingListings: () => api.get('/admin/listings/pending'),
  reviewListing:(id,d) => api.post(`/admin/listings/${id}`, d),
  flags:           () => api.get('/admin/flags'),
  resolveFlag:  (id,d) => api.post(`/admin/flags/${id}/resolve`, d),
  banUser:      (id,d) => api.post(`/admin/users/${id}/ban`, d),
};
