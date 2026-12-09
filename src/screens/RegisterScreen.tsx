import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, User, Mail, Lock, Phone, MapPin, ArrowRight, Eye, EyeOff, Printer, CheckCircle2, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export const RegisterScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [phoneVerificationToken, setPhoneVerificationToken] = useState<string | null>(null);
  const [verifiedPhone, setVerifiedPhone] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (phoneVerificationToken && phone.trim() !== verifiedPhone) {
      setPhoneVerificationToken(null);
      setVerifiedPhone('');
      setOtpSent(false);
      setOtpCode('');
    }
  }, [phone, phoneVerificationToken, verifiedPhone]);

  const handleSendOtp = async () => {
    const cleanPhone = phone.trim();
    if (cleanPhone.replace(/\D/g, '').length < 10) {
      Alert.alert('Perhatian', 'Masukkan nomor WhatsApp / HP yang valid (minimal 10 digit).');
      return;
    }

    try {
      setSendingOtp(true);
      const res = await api.sendPhoneOtp(cleanPhone);
      if (res.success) {
        setOtpSent(true);
        setResendCooldown(45);
        Alert.alert('OTP Terkirim', 'Kode OTP 6 digit telah dikirim ke WhatsApp Anda.');
      } else {
        Alert.alert('Gagal', res.error || 'Gagal mengirim kode OTP');
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengirim kode OTP');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6}$/.test(otpCode.trim())) {
      Alert.alert('Perhatian', 'Masukkan 6 digit kode OTP.');
      return;
    }

    try {
      setVerifyingOtp(true);
      const res = await api.verifyPhoneOtp(phone.trim(), otpCode.trim());
      if (res.success && res.data?.verificationToken) {
        setPhoneVerificationToken(res.data.verificationToken);
        setVerifiedPhone(phone.trim());
        Alert.alert('Berhasil', 'Nomor HP Anda berhasil diverifikasi.');
      } else {
        Alert.alert('Verifikasi Gagal', res.error || 'Kode OTP tidak sesuai');
      }
    } catch (err: any) {
      Alert.alert('Verifikasi Gagal', err.message || 'Kode OTP tidak sesuai');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim() || !phone.trim()) {
      Alert.alert('Perhatian', 'Nama, email, nomor HP, dan password wajib diisi.');
      return;
    }

    if (!phoneVerificationToken) {
      Alert.alert('Perhatian', 'Silakan verifikasi nomor HP Anda dengan kode OTP terlebih dahulu.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Perhatian', 'Password minimal 6 karakter.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      Alert.alert('Perhatian', 'Format email tidak valid.');
      return;
    }

    try {
      setLoading(true);
      const res = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        phoneVerificationToken,
        address: address.trim() || undefined,
      });

      if (res.success) {
        Alert.alert(
          '🎉 Akun Berhasil Dibuat!',
          'Selamat bergabung dengan PrintWere. Silakan masuk dengan akun baru Anda.',
          [{ text: 'Masuk Sekarang', onPress: () => navigation.popToTop() }]
        );
      } else {
        Alert.alert('Gagal', res.error || 'Gagal mendaftar akun');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Nav */}
      <View style={styles.topNav}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.topNavTitle}>Daftar Akun Baru</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.brandBox}>
            <View style={styles.brandLogo}>
              <Printer size={28} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>Bergabung dengan PrintWere</Text>
            <Text style={styles.subTitle}>Pesan dan pantau kebutuhan cetak Anda kapan saja.</Text>
          </View>

          {/* Form */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Informasi Akun</Text>

            {/* Nama */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Nama Lengkap *</Text>
              <View style={styles.inputRow}>
                <User size={18} color="#94A3B8" />
                <TextInput
                  style={styles.textInput}
                  placeholder="Contoh: Budi Santoso"
                  placeholderTextColor="#94A3B8"
                  value={name}
                  onChangeText={setName}
                  returnKeyType="next"
                />
              </View>
            </View>

            {/* Email */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email *</Text>
              <View style={styles.inputRow}>
                <Mail size={18} color="#94A3B8" />
                <TextInput
                  style={styles.textInput}
                  placeholder="nama@email.com"
                  placeholderTextColor="#94A3B8"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
              </View>
            </View>

            {/* Password */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Password (Min. 6 Karakter) *</Text>
              <View style={styles.inputRow}>
                <Lock size={18} color="#94A3B8" />
                <TextInput
                  style={styles.textInput}
                  placeholder="••••••••"
                  placeholderTextColor="#94A3B8"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPass}
                  returnKeyType="next"
                />
                <TouchableOpacity onPress={() => setShowPass(!showPass)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  {showPass
                    ? <EyeOff size={18} color="#94A3B8" />
                    : <Eye size={18} color="#94A3B8" />
                  }
                </TouchableOpacity>
              </View>
            </View>

            {/* Phone & OTP */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Nomor WhatsApp / HP (Wajib Verifikasi) *</Text>
              <View style={styles.phoneRow}>
                <View style={[styles.inputRow, { flex: 1, minWidth: 0 }]}>
                  <Phone size={18} color="#94A3B8" />
                  <TextInput
                    style={styles.textInput}
                    placeholder="081234567890"
                    placeholderTextColor="#94A3B8"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    returnKeyType="next"
                  />
                </View>
                <TouchableOpacity
                  style={[
                    styles.otpBtn,
                    (sendingOtp || resendCooldown > 0 || Boolean(phoneVerificationToken)) && { opacity: 0.65 },
                    Boolean(phoneVerificationToken) && styles.otpBtnVerified,
                  ]}
                  onPress={handleSendOtp}
                  disabled={sendingOtp || resendCooldown > 0 || Boolean(phoneVerificationToken)}
                >
                  {sendingOtp ? (
                    <ActivityIndicator size="small" color="#2563EB" />
                  ) : phoneVerificationToken ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={14} color="#059669" />
                      <Text style={[styles.otpBtnText, { color: '#059669' }]}>Verified</Text>
                    </View>
                  ) : (
                    <Text style={styles.otpBtnText}>
                      {resendCooldown > 0 ? `${resendCooldown}s` : otpSent ? 'Kirim Ulang' : 'Kirim OTP'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

              {otpSent && !phoneVerificationToken && (
                <View style={styles.otpBox}>
                  <Text style={styles.otpBoxTitle}>Masukkan 6 digit kode OTP dari WhatsApp:</Text>
                  <View style={styles.phoneRow}>
                    <TextInput
                      style={[styles.inputRow, styles.otpInput]}
                      placeholder="6 digit OTP"
                      placeholderTextColor="#94A3B8"
                      value={otpCode}
                      onChangeText={(text) => setOtpCode(text.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                    <TouchableOpacity
                      style={[styles.verifyBtn, (verifyingOtp || otpCode.length !== 6) && { opacity: 0.6 }]}
                      onPress={handleVerifyOtp}
                      disabled={verifyingOtp || otpCode.length !== 6}
                    >
                      {verifyingOtp ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.verifyBtnText}>Verifikasi</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {phoneVerificationToken && (
                <View style={styles.verifiedBadge}>
                  <ShieldCheck size={14} color="#059669" />
                  <Text style={styles.verifiedBadgeText}>Nomor HP terverifikasi (1 nomor untuk 1 akun)</Text>
                </View>
              )}

              <Text style={styles.fieldHint}>Digunakan untuk login, verifikasi akun, dan notifikasi WhatsApp</Text>
            </View>

            {/* Address */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Alamat Pengiriman (Opsional)</Text>
              <View style={[styles.inputRow, { height: 72, alignItems: 'flex-start', paddingTop: 10 }]}>
                <MapPin size={18} color="#94A3B8" style={{ marginTop: 2 }} />
                <TextInput
                  style={[styles.textInput, { height: 56 }]}
                  placeholder="Alamat lengkap domisili"
                  placeholderTextColor="#94A3B8"
                  value={address}
                  onChangeText={setAddress}
                  multiline
                  returnKeyType="done"
                />
              </View>
            </View>

            {/* Submit */}
            <TouchableOpacity
              style={[styles.submitBtn, loading && { opacity: 0.7 }]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.submitBtnText}>Daftar Sekarang</Text>
                  <ArrowRight size={16} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Login Switch */}
          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Sudah punya akun?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.switchLink}>Masuk Akun</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  topNav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  backButton: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center',
  },
  topNavTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 20, paddingBottom: 50, width: '100%', maxWidth: 480, alignSelf: 'center' },
  brandBox: { alignItems: 'center', marginBottom: 20, marginTop: 8 },
  brandLogo: {
    width: 60, height: 60, borderRadius: 18,
    backgroundColor: '#2563EB', justifyContent: 'center', alignItems: 'center',
    marginBottom: 10, shadowColor: '#2563EB', shadowOpacity: 0.3,
    shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5,
  },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  subTitle: { fontSize: 12, color: '#64748B', marginTop: 4, textAlign: 'center' },
  formCard: {
    backgroundColor: '#FFFFFF', borderRadius: 24, padding: 20,
    borderWidth: 1, borderColor: '#E2E8F0', gap: 14,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  formTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 2 },
  fieldGroup: { gap: 5 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#475569' },
  fieldHint: { fontSize: 10, color: '#94A3B8', marginTop: 2 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#F8FAFC', borderRadius: 14,
    borderWidth: 1, borderColor: '#E2E8F0',
    paddingHorizontal: 14, height: 48,
  },
  textInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  otpBtn: {
    height: 48, paddingHorizontal: 12, borderRadius: 14,
    borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF',
    justifyContent: 'center', alignItems: 'center',
  },
  otpBtnVerified: { borderColor: '#A7F3D0', backgroundColor: '#ECFDF5' },
  otpBtnText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  otpBox: {
    backgroundColor: '#EFF6FF', borderRadius: 14, borderWidth: 1, borderColor: '#BFDBFE',
    padding: 10, gap: 8, marginTop: 4,
  },
  otpBoxTitle: { fontSize: 11, fontWeight: '600', color: '#1E40AF' },
  otpInput: { flex: 1, minWidth: 0, fontSize: 13, color: '#0F172A', backgroundColor: '#FFFFFF' },
  verifyBtn: {
    height: 48, paddingHorizontal: 14, borderRadius: 14,
    backgroundColor: '#2563EB', justifyContent: 'center', alignItems: 'center',
  },
  verifyBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  verifiedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0',
    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginTop: 4,
  },
  verifiedBadgeText: { fontSize: 11, fontWeight: '600', color: '#065F46', flex: 1, flexShrink: 1 },
  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#2563EB', paddingVertical: 15, borderRadius: 16, marginTop: 6,
    shadowColor: '#2563EB', shadowOpacity: 0.3, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  switchRow: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    gap: 6, marginTop: 22,
  },
  switchText: { fontSize: 13, color: '#64748B' },
  switchLink: { fontSize: 13, fontWeight: '700', color: '#2563EB' },
});
