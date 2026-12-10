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
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react-native';
import { api } from '../services/api';

type Channel = 'WA' | 'EMAIL';

export const ForgotPasswordScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'request' | 'verify' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState<Channel>('WA');
  const [maskedTarget, setMaskedTarget] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (!identifier.trim()) {
      Alert.alert('Perhatian', 'Masukkan email atau nomor HP akun Anda.');
      return;
    }
    try {
      setLoading(true);
      const res = await api.sendPasswordResetOtp(identifier.trim(), channel);
      if (res.success) {
        setMaskedTarget(res.maskedTarget || '');
        setCooldown(45);
        setStep('verify');
        Alert.alert('OTP Terkirim', res.message || 'Kode OTP berhasil dikirim.');
      } else {
        Alert.alert('Gagal', res.error || 'Gagal mengirim kode OTP.');
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengirim kode OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6}$/.test(otpCode.trim())) {
      Alert.alert('Perhatian', 'Masukkan 6 digit kode OTP.');
      return;
    }
    try {
      setLoading(true);
      const res = await api.verifyPasswordResetOtp(identifier.trim(), channel, otpCode.trim());
      if (res.success && res.resetToken) {
        setResetToken(res.resetToken);
        setStep('reset');
      } else {
        Alert.alert('Gagal', res.error || 'Kode OTP tidak sesuai.');
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Verifikasi OTP gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (newPassword.length < 6) {
      Alert.alert('Perhatian', 'Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Perhatian', 'Konfirmasi kata sandi tidak cocok.');
      return;
    }
    try {
      setLoading(true);
      const res = await api.resetPassword(resetToken, newPassword);
      if (res.success) {
        Alert.alert('Berhasil', 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Gagal', res.error || 'Gagal memperbarui kata sandi.');
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal memperbarui kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topNav}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.topNavTitle} numberOfLines={1}>Lupa Kata Sandi</Text>
        <View style={{ width: 38 }} />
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
          <View style={styles.headerBox}>
            <View style={styles.iconCircle}>
              <KeyRound size={26} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>Atur Ulang Kata Sandi</Text>
            <Text style={styles.subTitle}>
              Verifikasi melalui OTP WhatsApp atau Gmail sebelum mengganti kata sandi baru.
            </Text>
          </View>

          <View style={styles.stepsRow}>
            <View style={[styles.stepPill, step === 'request' && styles.stepPillActive]}>
              <Text style={[styles.stepPillText, step === 'request' && styles.stepPillTextActive]}>1. Kirim OTP</Text>
            </View>
            <View style={[styles.stepPill, step === 'verify' && styles.stepPillActive]}>
              <Text style={[styles.stepPillText, step === 'verify' && styles.stepPillTextActive]}>2. Verifikasi</Text>
            </View>
            <View style={[styles.stepPill, step === 'reset' && styles.stepPillActive]}>
              <Text style={[styles.stepPillText, step === 'reset' && styles.stepPillTextActive]}>3. Sandi Baru</Text>
            </View>
          </View>

          <View style={styles.card}>
            {step === 'request' && (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Email atau Nomor HP Terdaftar</Text>
                  <View style={styles.inputRow}>
                    <Mail size={18} color="#94A3B8" />
                    <TextInput
                      style={styles.textInput}
                      placeholder="nama@email.com atau 08123456789"
                      placeholderTextColor="#94A3B8"
                      value={identifier}
                      onChangeText={setIdentifier}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Kirim OTP Melalui:</Text>
                  <View style={styles.channelRow}>
                    <TouchableOpacity
                      style={[styles.channelBtn, channel === 'WA' && styles.channelBtnWaActive]}
                      onPress={() => setChannel('WA')}
                    >
                      <MessageCircle size={16} color={channel === 'WA' ? '#047857' : '#64748B'} />
                      <Text style={[styles.channelText, channel === 'WA' && { color: '#047857' }]}>
                        WhatsApp
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.channelBtn, channel === 'EMAIL' && styles.channelBtnMailActive]}
                      onPress={() => setChannel('EMAIL')}
                    >
                      <Mail size={16} color={channel === 'EMAIL' ? '#1D4ED8' : '#64748B'} />
                      <Text style={[styles.channelText, channel === 'EMAIL' && { color: '#1D4ED8' }]}>
                        Gmail
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                  onPress={handleSendOtp}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      Kirim OTP ke {channel === 'WA' ? 'WhatsApp' : 'Gmail'}
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            )}

            {step === 'verify' && (
              <>
                <View style={styles.infoBanner}>
                  <Text style={styles.infoBannerText}>
                    Kode OTP 6 digit telah dikirim ke {channel === 'WA' ? 'WhatsApp' : 'Gmail'}
                    {maskedTarget ? ` (${maskedTarget})` : ''}. Berlaku 5 menit.
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Masukkan 6 Digit Kode OTP</Text>
                  <View style={styles.inputRow}>
                    <ShieldCheck size={18} color="#94A3B8" />
                    <TextInput
                      style={styles.textInput}
                      placeholder="123456"
                      placeholderTextColor="#94A3B8"
                      value={otpCode}
                      onChangeText={(t) => setOtpCode(t.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtn, (loading || otpCode.length !== 6) && { opacity: 0.65 }]}
                  onPress={handleVerifyOtp}
                  disabled={loading || otpCode.length !== 6}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verifikasi OTP</Text>
                  )}
                </TouchableOpacity>

                <View style={styles.verifyFooter}>
                  <TouchableOpacity onPress={() => setStep('request')}>
                    <Text style={styles.linkMuted}>← Ubah akun / metode</Text>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={cooldown > 0 || loading} onPress={handleSendOtp}>
                    <Text style={[styles.linkBlue, cooldown > 0 && { color: '#94A3B8' }]}>
                      {cooldown > 0 ? `Kirim ulang (${cooldown}d)` : 'Kirim Ulang OTP'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {step === 'reset' && (
              <>
                <View style={styles.successBanner}>
                  <CheckCircle2 size={16} color="#059669" />
                  <Text style={styles.successBannerText}>
                    OTP terverifikasi! Silakan buat kata sandi baru.
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Kata Sandi Baru</Text>
                  <View style={styles.inputRow}>
                    <Lock size={18} color="#94A3B8" />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Minimal 6 karakter"
                      placeholderTextColor="#94A3B8"
                      value={newPassword}
                      onChangeText={setNewPassword}
                      secureTextEntry={!showPass}
                    />
                    <TouchableOpacity onPress={() => setShowPass(!showPass)}>
                      {showPass ? <EyeOff size={18} color="#94A3B8" /> : <Eye size={18} color="#94A3B8" />}
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Konfirmasi Kata Sandi Baru</Text>
                  <View style={styles.inputRow}>
                    <Lock size={18} color="#94A3B8" />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Ulangi kata sandi baru"
                      placeholderTextColor="#94A3B8"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry={!showPass}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
                  onPress={handleResetPassword}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Simpan Kata Sandi Baru</Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topNavTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 20, width: '100%', maxWidth: 480, alignSelf: 'center', gap: 16 },
  headerBox: { alignItems: 'center', marginTop: 8, gap: 6 },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  subTitle: { fontSize: 12, color: '#64748B', textAlign: 'center', lineHeight: 18 },
  stepsRow: { flexDirection: 'row', gap: 8 },
  stepPill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  stepPillActive: { backgroundColor: '#EFF6FF', borderColor: '#93C5FD' },
  stepPillText: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  stepPillTextActive: { color: '#1D4ED8', fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 14,
  },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#475569' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    height: 48,
  },
  textInput: { flex: 1, minWidth: 0, fontSize: 13, color: '#0F172A' },
  channelRow: { flexDirection: 'row', gap: 10 },
  channelBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  channelBtnWaActive: { backgroundColor: '#ECFDF5', borderColor: '#10B981' },
  channelBtnMailActive: { backgroundColor: '#EFF6FF', borderColor: '#3B82F6' },
  channelText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  primaryBtn: {
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  infoBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 12,
  },
  infoBannerText: { fontSize: 12, color: '#1E40AF', lineHeight: 18 },
  verifyFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  linkMuted: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  linkBlue: { fontSize: 12, color: '#2563EB', fontWeight: '700' },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 12,
  },
  successBannerText: { flex: 1, fontSize: 12, color: '#065F46', fontWeight: '600' },
});
