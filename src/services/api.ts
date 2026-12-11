import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_BASE_URL = 'https://printwere.vercel.app';
const STORAGE_KEY_BASE_URL = '@printwere_base_url';
const STORAGE_KEY_TOKEN = '@printwere_token';

let cachedBaseUrl: string | null = null;

export async function getBaseUrl(): Promise<string> {
  if (cachedBaseUrl) return cachedBaseUrl;
  const stored = await AsyncStorage.getItem(STORAGE_KEY_BASE_URL);
  cachedBaseUrl = stored || DEFAULT_BASE_URL;
  return cachedBaseUrl;
}

export async function setBaseUrl(url: string): Promise<void> {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  cachedBaseUrl = cleanUrl;
  await AsyncStorage.setItem(STORAGE_KEY_BASE_URL, cleanUrl);
}

export async function getToken(): Promise<string | null> {
  return await AsyncStorage.getItem(STORAGE_KEY_TOKEN);
}

export async function setToken(token: string | null): Promise<void> {
  if (token) {
    await AsyncStorage.setItem(STORAGE_KEY_TOKEN, token);
  } else {
    await AsyncStorage.removeItem(STORAGE_KEY_TOKEN);
  }
}

async function request(endpoint: string, options: RequestInit = {}): Promise<any> {
  const baseUrl = await getBaseUrl();
  const token = await getToken();

  const headers: Record<string, string> = {
    'Accept': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  
  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const errorMsg = data?.error || `HTTP ${res.status}: Gagal memproses permintaan`;
      throw new Error(errorMsg);
    }

    return data;
  } catch (error: any) {
    console.error(`API Error on [${url}]:`, error);
    throw error;
  }
}

export const api = {
  // Auth
  login: async (identifier: string, password: string) => {
    return request('/api/mobile/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, email: identifier, password }),
    });
  },

  sendPhoneOtp: async (phone: string) => {
    return request('/api/auth/send-phone-otp', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  },

  verifyPhoneOtp: async (phone: string, code: string) => {
    return request('/api/auth/verify-phone-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, code }),
    });
  },

  sendPasswordResetOtp: async (identifier: string, channel: 'WA' | 'EMAIL') => {
    return request('/api/auth/forgot-password/send-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier, channel }),
    });
  },

  verifyPasswordResetOtp: async (identifier: string, channel: 'WA' | 'EMAIL', code: string) => {
    return request('/api/auth/forgot-password/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier, channel, code }),
    });
  },

  resetPassword: async (resetToken: string, newPassword: string) => {
    return request('/api/auth/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify({ resetToken, newPassword }),
    });
  },

  register: async (payload: { name: string; email: string; password: string; phone: string; phoneVerificationToken: string; address?: string }) => {
    return request('/api/mobile/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getProfile: async () => {
    return request('/api/mobile/profile');
  },

  updateProfile: async (payload: { name?: string; phone?: string; address?: string }) => {
    return request('/api/mobile/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // Products
  getProducts: async () => {
    return request('/api/products');
  },

  getProductById: async (id: string) => {
    return request(`/api/products/${id}`);
  },

  // Orders
  getMyOrders: async (status?: string) => {
    const query = status && status !== 'all' ? `?status=${status}` : '';
    return request(`/api/mobile/orders${query}`);
  },

  getOrderById: async (id: string) => {
    return request(`/api/mobile/orders/${id}`);
  },

  createOrder: async (orderData: {
    items: any[];
    totalAmount: number;
    paymentMethod: string;
    shippingAddress: string;
    shippingMethod: string;
    shippingCost: number;
    phone?: string;
  }) => {
    return request('/api/mobile/orders', {
      method: 'POST',
      body: JSON.stringify(orderData),
    });
  },

  // Midtrans Snap
  getSnapPayment: async (orderId: string) => {
    return request('/api/payment/snap', {
      method: 'POST',
      body: JSON.stringify({ orderId }),
    });
  },

  // Payment proof
  uploadPaymentProof: async (orderId: string, proofUrl: string) => {
    return request(`/api/mobile/orders/${orderId}/payment`, {
      method: 'POST',
      body: JSON.stringify({ paymentProof: proofUrl }),
    });
  },

  calculateShipping: async (payload: {
    address?: string;
    latitude?: number | null;
    longitude?: number | null;
    weightGrams?: number;
  }) => {
    return request('/api/shipping/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Addresses & Maps Place Search
  getAddresses: async () => {
    return request('/api/addresses');
  },

  createAddress: async (payload: {
    label: string;
    recipientName: string;
    recipientPhone: string;
    placeName?: string | null;
    fullAddress: string;
    detailNote?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    isDefault?: boolean;
  }) => {
    return request('/api/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAddress: async (id: string, payload: Record<string, any>) => {
    return request(`/api/addresses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteAddress: async (id: string) => {
    return request(`/api/addresses/${id}`, {
      method: 'DELETE',
    });
  },

  searchPlaces: async (query: string) => {
    return request(`/api/places/search?q=${encodeURIComponent(query)}`);
  },

  // File upload (multipart)
  uploadFile: async (fileUri: string, fileName: string, mimeType: string = 'image/jpeg') => {
    const formData = new FormData();
    // @ts-ignore: React Native form data file
    formData.append('file', {
      uri: fileUri,
      name: fileName,
      type: mimeType,
    });

    return request('/api/mobile/upload', {
      method: 'POST',
      body: formData,
    });
  },
};
