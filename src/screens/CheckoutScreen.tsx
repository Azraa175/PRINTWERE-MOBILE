import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { 
  ArrowLeft, 
  MapPin, 
  Truck, 
  CreditCard, 
  CheckCircle2, 
  ShieldCheck, 
  Store,
  QrCode,
  Plus,
  ExternalLink
} from 'lucide-react-native';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { AddressBookModal } from '../components/AddressBookModal';
import { UserAddress } from '../types';

export const CheckoutScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { items, totalAmount, clearCart } = useCart();
  const { user } = useAuth();

  const [recipientName, setRecipientName] = useState(user?.name || '');
  const [recipientPhone, setRecipientPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(user?.bio || '');
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<UserAddress | null>(null);
  const [addressModalVisible, setAddressModalVisible] = useState(false);

  const [deliveryType, setDeliveryType] = useState<'PICKUP' | 'JNE_SAMEDAY' | 'GOSEND_GRAB'>('PICKUP');
  const [shippingRates, setShippingRates] = useState<{
    PICKUP: { cost: number; desc: string };
    JNE_SAMEDAY: { cost: number; desc: string };
    GOSEND_GRAB: { cost: number; desc: string };
  }>({
    PICKUP: { cost: 0, desc: 'Gratis ongkir' },
    JNE_SAMEDAY: { cost: 15000, desc: 'RajaOngkir (≤ 1–2 kg)' },
    GOSEND_GRAB: { cost: 22000, desc: 'Kurir instan dalam kota' },
  });
  const [calculatingShipping, setCalculatingShipping] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'TRANSFER' | 'QRIS' | 'COD'>('TRANSFER');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const applySavedAddress = useCallback((addr: UserAddress) => {
    setSelectedAddress(addr);
    setRecipientName(addr.recipientName);
    setRecipientPhone(addr.recipientPhone);
    setShippingAddress(
      addr.detailNote ? `${addr.fullAddress}\n(${addr.detailNote})` : addr.fullAddress
    );
  }, []);

  const fetchAddresses = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.getAddresses();
      if (res.success && Array.isArray(res.data)) {
        setAddresses(res.data);
        if (res.data.length > 0 && !selectedAddress) {
          const def = res.data.find((a: UserAddress) => a.isDefault) || res.data[0];
          applySavedAddress(def);
        }
      }
    } catch {
      // Ignore transient address fetch errors
    }
  }, [user, applySavedAddress, selectedAddress]);

  useEffect(() => {
    fetchAddresses();
  }, [fetchAddresses]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setCalculatingShipping(true);
        const res = await api.calculateShipping({
          address: shippingAddress || selectedAddress?.fullAddress || '',
          latitude: selectedAddress?.latitude ?? null,
          longitude: selectedAddress?.longitude ?? null,
          weightGrams: 1000,
        });
        if (res.success && Array.isArray(res.data?.options)) {
          const next = {
            PICKUP: { cost: 0, desc: 'Gratis ongkir' },
            JNE_SAMEDAY: { cost: 15000, desc: 'RajaOngkir (≤ 1–2 kg)' },
            GOSEND_GRAB: { cost: 22000, desc: 'Kurir instan dalam kota' },
          };
          for (const opt of res.data.options) {
            if (opt.id === 'JNE_SAMEDAY') {
              next.JNE_SAMEDAY = { cost: opt.cost, desc: `${opt.description} · ${opt.etd}` };
            } else if (opt.id === 'GOSEND_GRAB') {
              next.GOSEND_GRAB = { cost: opt.cost, desc: `${opt.description} · ${opt.etd}` };
            }
          }
          setShippingRates(next);
        }
      } catch {
        // Keep fallback rates on transient error
      } finally {
        setCalculatingShipping(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [shippingAddress, selectedAddress]);

  const shippingCost = shippingRates[deliveryType]?.cost ?? 0;
  const grandTotal = totalAmount + shippingCost;

  const formatRupiah = (val: number) => {
    return 'Rp ' + Math.round(val).toLocaleString('id-ID');
  };

  const handlePlaceOrder = async () => {
    if (!shippingAddress.trim() || shippingAddress.trim().length < 5) {
      Alert.alert('Perhatian', 'Mohon lengkapi alamat pengiriman / domisili Anda.');
      return;
    }

    if (!recipientPhone.trim()) {
      Alert.alert('Perhatian', 'Mohon cantumkan nomor WhatsApp / HP yang aktif.');
      return;
    }

    try {
      setIsSubmitting(true);

      // Upload local design files if needed
      const orderItems = [];
      for (const item of items) {
        let uploadedUrl = null;
        if (item.fileUri) {
          try {
            const upRes = await api.uploadFile(item.fileUri, item.fileName || 'desain.jpg');
            if (upRes.success) {
              uploadedUrl = upRes.fileUrl;
            }
          } catch (upErr) {
            console.log('Failed to upload design:', upErr);
          }
        }

        orderItems.push({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
          width: item.width,
          height: item.height,
          fileUrl: uploadedUrl,
          notes: item.notes,
          options: item.options,
        });
      }

      const fullShippingText = selectedAddress?.mapsUrl
        ? `${recipientName.trim()} (${recipientPhone.trim()})\n${shippingAddress.trim()}\nMaps: ${selectedAddress.mapsUrl}`
        : `${recipientName.trim()} (${recipientPhone.trim()})\n${shippingAddress.trim()}`;

      const res = await api.createOrder({
        items: orderItems,
        totalAmount: grandTotal,
        paymentMethod,
        phone: recipientPhone.trim(),
        shippingAddress: fullShippingText,
        shippingMethod:
          deliveryType === 'PICKUP'
            ? 'Ambil di Toko'
            : deliveryType === 'JNE_SAMEDAY'
            ? 'JNE Same Day'
            : 'GoSend / GrabExpress',
        shippingCost,
      });

      if (res.success && res.data) {
        clearCart();
        const createdOrder = res.data;
        if (paymentMethod === 'QRIS') {
          Alert.alert(
            'Pesanan Dibuat!',
            `No. Pesanan: ${createdOrder.orderNo}\nSilakan selesaikan pembayaran online via Midtrans.`,
            [
              {
                text: 'Bayar Sekarang',
                onPress: async () => {
                  try {
                    const snapRes = await api.getSnapPayment(createdOrder.id);
                    if (snapRes.success && snapRes.redirectUrl) {
                      Linking.openURL(snapRes.redirectUrl);
                    }
                  } catch (e) {
                    console.log('Open snap error:', e);
                  }
                  navigation.replace('OrderDetail', { orderId: createdOrder.id });
                },
              },
              {
                text: 'Nanti',
                onPress: () => navigation.replace('OrderDetail', { orderId: createdOrder.id }),
              },
            ]
          );
        } else {
          // TRANSFER / COD: go to upload payment proof
          Alert.alert(
            'Pesanan Dibuat!',
            `No. Pesanan: ${createdOrder.orderNo}\nSilakan upload bukti pembayaran.`,
            [
              {
                text: 'Unggah Bukti',
                onPress: () => navigation.replace('PaymentUpload', { orderId: createdOrder.id }),
              },
              {
                text: 'Lihat Detail',
                onPress: () => navigation.replace('OrderDetail', { orderId: createdOrder.id }),
              },
            ]
          );
        }
      } else {
        Alert.alert('Gagal', res.error || 'Gagal memproses pesanan');
      }
    } catch (err: any) {
      Alert.alert('Kesalahan', err.message || 'Gagal membuat pesanan');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Top Nav */}
      <View style={styles.topNav}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.topNavTitle}>Checkout</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 100 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Recipient Card */}
        <View style={styles.sectionCard}>
          <View style={[styles.sectionHeader, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 150 }}>
              <MapPin size={18} color="#2563EB" />
              <Text style={styles.sectionTitle}>Info Penerima &amp; Alamat</Text>
            </View>
            <TouchableOpacity
              style={styles.chooseAddrBtn}
              onPress={() => setAddressModalVisible(true)}
            >
              <Plus size={13} color="#2563EB" />
              <Text style={styles.chooseAddrBtnText}>
                {addresses.length > 0 ? 'Pilih / Tambah' : 'Tambah Alamat'}
              </Text>
            </TouchableOpacity>
          </View>

          {addresses.length > 0 && (
            <View style={{ gap: 8 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {addresses.map((addr) => {
                  const active = selectedAddress?.id === addr.id;
                  return (
                    <TouchableOpacity
                      key={addr.id}
                      style={[styles.addrPill, active && styles.addrPillActive]}
                      onPress={() => applySavedAddress(addr)}
                    >
                      <MapPin size={12} color={active ? '#FFFFFF' : '#475569'} />
                      <Text style={[styles.addrPillText, active && { color: '#FFFFFF' }]}>
                        {addr.label}{addr.isDefault ? ' (Utama)' : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {selectedAddress?.mapsUrl && (
                <TouchableOpacity
                  style={styles.mapsConnectedBanner}
                  onPress={() => Linking.openURL(selectedAddress.mapsUrl!)}
                >
                  <Text style={styles.mapsConnectedText} numberOfLines={1}>
                    📍 Koordinat terhubung{selectedAddress.placeName ? `: ${selectedAddress.placeName}` : ''}
                  </Text>
                  <ExternalLink size={13} color="#2563EB" />
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Nama</Text>
            <TextInput
              style={styles.textInput}
              value={recipientName}
              onChangeText={setRecipientName}
              placeholder="Nama pemesan"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>No. WhatsApp</Text>
            <TextInput
              style={styles.textInput}
              value={recipientPhone}
              onChangeText={setRecipientPhone}
              placeholder="081234567890"
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Alamat</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              value={shippingAddress}
              onChangeText={setShippingAddress}
              placeholder="Alamat lengkap"
              multiline
            />
          </View>
        </View>

        {/* Delivery Options */}
        <View style={styles.sectionCard}>
          <View style={[styles.sectionHeader, { justifyContent: 'space-between' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Truck size={18} color="#2563EB" />
              <Text style={styles.sectionTitle}>Pengiriman</Text>
            </View>
            {calculatingShipping && <ActivityIndicator size="small" color="#2563EB" />}
          </View>

          <View style={styles.optionsList}>
            <TouchableOpacity
              style={[styles.optionCard, deliveryType === 'PICKUP' && styles.optionCardActive]}
              onPress={() => setDeliveryType('PICKUP')}
            >
              <View style={styles.optionLeft}>
                <Store size={20} color={deliveryType === 'PICKUP' ? '#2563EB' : '#64748B'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.optionName, deliveryType === 'PICKUP' && styles.optionNameActive]}>
                    Ambil di Toko
                  </Text>
                  <Text style={styles.optionSub}>{shippingRates.PICKUP.desc}</Text>
                </View>
              </View>
              <Text style={styles.optionCost}>Rp 0</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.optionCard, deliveryType === 'JNE_SAMEDAY' && styles.optionCardActive]}
              onPress={() => setDeliveryType('JNE_SAMEDAY')}
            >
              <View style={styles.optionLeft}>
                <Truck size={20} color={deliveryType === 'JNE_SAMEDAY' ? '#2563EB' : '#64748B'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.optionName, deliveryType === 'JNE_SAMEDAY' && styles.optionNameActive]}>
                    JNE Same Day
                  </Text>
                  <Text style={styles.optionSub}>{shippingRates.JNE_SAMEDAY.desc}</Text>
                </View>
              </View>
              <Text style={styles.optionCost}>{formatRupiah(shippingRates.JNE_SAMEDAY.cost)}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.optionCard, deliveryType === 'GOSEND_GRAB' && styles.optionCardActive]}
              onPress={() => setDeliveryType('GOSEND_GRAB')}
            >
              <View style={styles.optionLeft}>
                <Truck size={20} color={deliveryType === 'GOSEND_GRAB' ? '#2563EB' : '#64748B'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.optionName, deliveryType === 'GOSEND_GRAB' && styles.optionNameActive]}>
                    GoSend / GrabExpress
                  </Text>
                  <Text style={styles.optionSub}>{shippingRates.GOSEND_GRAB.desc}</Text>
                </View>
              </View>
              <Text style={styles.optionCost}>{formatRupiah(shippingRates.GOSEND_GRAB.cost)}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Payment Methods */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <CreditCard size={18} color="#2563EB" />
            <Text style={styles.sectionTitle}>Pembayaran</Text>
          </View>

          <View style={styles.optionsList}>
            <TouchableOpacity
              style={[styles.optionCard, paymentMethod === 'TRANSFER' && styles.optionCardActive]}
              onPress={() => setPaymentMethod('TRANSFER')}
            >
              <View style={styles.optionLeft}>
                <CreditCard size={20} color={paymentMethod === 'TRANSFER' ? '#2563EB' : '#64748B'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.optionName, paymentMethod === 'TRANSFER' && styles.optionNameActive]}>
                    Transfer Bank / Virtual Account
                  </Text>
                  <Text style={styles.optionSub}>BCA, Mandiri, BRI, BNI (Upload bukti bayar)</Text>
                </View>
              </View>
              {paymentMethod === 'TRANSFER' && <CheckCircle2 size={18} color="#2563EB" />}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.optionCard, paymentMethod === 'QRIS' && styles.optionCardActive]}
              onPress={() => setPaymentMethod('QRIS')}
            >
              <View style={styles.optionLeft}>
                <QrCode size={20} color={paymentMethod === 'QRIS' ? '#2563EB' : '#64748B'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.optionName, paymentMethod === 'QRIS' && styles.optionNameActive]}>
                    QRIS / E-Wallet
                  </Text>
                  <Text style={styles.optionSub}>GoPay, OVO, DANA</Text>
                </View>
              </View>
              {paymentMethod === 'QRIS' && <CheckCircle2 size={18} color="#2563EB" />}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.optionCard, paymentMethod === 'COD' && styles.optionCardActive]}
              onPress={() => setPaymentMethod('COD')}
            >
              <View style={styles.optionLeft}>
                <Store size={20} color={paymentMethod === 'COD' ? '#2563EB' : '#64748B'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.optionName, paymentMethod === 'COD' && styles.optionNameActive]}>
                    Bayar di Kasir
                  </Text>
                  <Text style={styles.optionSub}>Bayar tunai saat diambil</Text>
                </View>
              </View>
              {paymentMethod === 'COD' && <CheckCircle2 size={18} color="#2563EB" />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Cost Summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Ringkasan</Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Produk ({items.length} item)</Text>
            <Text style={styles.summaryValue}>{formatRupiah(totalAmount)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Ongkir</Text>
            <Text style={styles.summaryValue}>{formatRupiah(shippingCost)}</Text>
          </View>

          <View style={[styles.summaryRow, styles.grandTotalRow]}>
            <Text style={styles.grandTotalLabel}>Total Tagihan</Text>
            <Text style={styles.grandTotalValue}>{formatRupiah(grandTotal)}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Place Order Button */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={styles.bottomPriceCol}>
          <Text style={styles.bottomLabel}>Total Tagihan</Text>
          <Text style={styles.bottomValue} numberOfLines={1} adjustsFontSizeToFit>{formatRupiah(grandTotal)}</Text>
        </View>

        <TouchableOpacity 
          style={[styles.placeOrderBtn, isSubmitting && { opacity: 0.7 }]} 
          onPress={handlePlaceOrder}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.placeOrderBtnText}>Buat Pesanan</Text>
          )}
        </TouchableOpacity>
      </View>
      <AddressBookModal
        visible={addressModalVisible}
        onClose={() => setAddressModalVisible(false)}
        addresses={addresses}
        selectedAddressId={selectedAddress?.id}
        defaultRecipientName={user?.name || ''}
        defaultRecipientPhone={user?.phone || ''}
        onSelect={applySavedAddress}
        onRefresh={fetchAddresses}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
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
  topNavTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 110,
    gap: 14,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  chooseAddrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  chooseAddrBtnText: { fontSize: 11, fontWeight: '700', color: '#2563EB' },
  addrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addrPillActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  addrPillText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  mapsConnectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  mapsConnectedText: { fontSize: 11, fontWeight: '600', color: '#065F46', flex: 1 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  fieldGroup: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: '#0F172A',
  },
  textArea: {
    height: 64,
    textAlignVertical: 'top',
    paddingVertical: 8,
  },
  optionsList: {
    gap: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  optionCardActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  optionName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  optionNameActive: {
    color: '#1E40AF',
  },
  optionSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  optionCost: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  grandTotalRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  grandTotalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2563EB',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomPriceCol: {
    flex: 1,
    minWidth: 0,
    marginRight: 10,
  },
  bottomLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  bottomValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2563EB',
  },
  placeOrderBtn: {
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
    minWidth: 124,
    alignItems: 'center',
  },
  placeOrderBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
