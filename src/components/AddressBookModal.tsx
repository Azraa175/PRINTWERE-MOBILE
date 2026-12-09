import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MapPin,
  X,
  Plus,
  Search,
  CheckCircle2,
  ExternalLink,
  Trash2,
  Edit2,
  Star,
} from 'lucide-react-native';
import { api } from '../services/api';
import { PlaceSuggestion, UserAddress } from '../types';

interface AddressBookModalProps {
  visible: boolean;
  onClose: () => void;
  addresses: UserAddress[];
  selectedAddressId?: string | null;
  defaultRecipientName?: string;
  defaultRecipientPhone?: string;
  onSelect?: (address: UserAddress) => void;
  onRefresh: () => Promise<void> | void;
}

const LABEL_PRESETS = ['Rumah', 'Kantor', 'Kos', 'Toko'];

export const AddressBookModal: React.FC<AddressBookModalProps> = ({
  visible,
  onClose,
  addresses,
  selectedAddressId,
  defaultRecipientName = '',
  defaultRecipientPhone = '',
  onSelect,
  onRefresh,
}) => {
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<'list' | 'form'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);

  const [label, setLabel] = useState('Rumah');
  const [recipientName, setRecipientName] = useState(defaultRecipientName);
  const [recipientPhone, setRecipientPhone] = useState(defaultRecipientPhone);
  const [placeName, setPlaceName] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [detailNote, setDetailNote] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [mapsUrl, setMapsUrl] = useState<string | null>(null);
  const [isDefault, setIsDefault] = useState(false);

  useEffect(() => {
    if (!visible) {
      setView('list');
      setEditingId(null);
      setSuggestions([]);
      setSearchQuery('');
    }
  }, [visible]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (view !== 'form' || q.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await api.searchPlaces(q);
        if (res.success && Array.isArray(res.data)) {
          setSuggestions(res.data);
        }
      } catch {
        // Ignore transient search errors
      } finally {
        setSearching(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [searchQuery, view]);

  const openAddForm = () => {
    setEditingId(null);
    setLabel('Rumah');
    setRecipientName(defaultRecipientName);
    setRecipientPhone(defaultRecipientPhone);
    setPlaceName('');
    setFullAddress('');
    setDetailNote('');
    setLatitude(null);
    setLongitude(null);
    setMapsUrl(null);
    setIsDefault(addresses.length === 0);
    setSearchQuery('');
    setSuggestions([]);
    setView('form');
  };

  const openEditForm = (addr: UserAddress) => {
    setEditingId(addr.id);
    setLabel(addr.label || 'Rumah');
    setRecipientName(addr.recipientName);
    setRecipientPhone(addr.recipientPhone);
    setPlaceName(addr.placeName || '');
    setFullAddress(addr.fullAddress);
    setDetailNote(addr.detailNote || '');
    setLatitude(addr.latitude ?? null);
    setLongitude(addr.longitude ?? null);
    setMapsUrl(addr.mapsUrl ?? null);
    setIsDefault(addr.isDefault);
    setSearchQuery(addr.placeName || '');
    setSuggestions([]);
    setView('form');
  };

  const handlePickSuggestion = (place: PlaceSuggestion) => {
    setPlaceName(place.placeName);
    setFullAddress(place.fullAddress);
    setLatitude(place.latitude);
    setLongitude(place.longitude);
    setMapsUrl(place.mapsUrl);
    setSearchQuery(place.placeName);
    setSuggestions([]);
  };

  const handleSave = async () => {
    if (!recipientName.trim() || !recipientPhone.trim() || !fullAddress.trim()) {
      Alert.alert('Perhatian', 'Nama penerima, nomor HP, dan alamat lengkap wajib diisi.');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        label,
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        placeName: placeName.trim() || null,
        fullAddress: fullAddress.trim(),
        detailNote: detailNote.trim() || null,
        latitude,
        longitude,
        isDefault,
      };

      const res = editingId
        ? await api.updateAddress(editingId, payload)
        : await api.createAddress(payload);

      if (res.success && res.data) {
        await onRefresh();
        if (onSelect && !editingId) {
          onSelect(res.data);
          onClose();
          return;
        }
        setView('list');
      } else {
        Alert.alert('Gagal', res.error || 'Gagal menyimpan alamat');
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal menyimpan alamat');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addr: UserAddress) => {
    try {
      const res = await api.updateAddress(addr.id, { isDefault: true });
      if (res.success) {
        await onRefresh();
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengubah alamat utama');
    }
  };

  const handleDelete = (addr: UserAddress) => {
    Alert.alert('Hapus Alamat', `Yakin ingin menghapus alamat "${addr.label}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await api.deleteAddress(addr.id);
            if (res.success) await onRefresh();
          } catch (err: any) {
            Alert.alert('Gagal', err.message || 'Gagal menghapus alamat');
          }
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: '#F8FAFC' }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.header, Platform.OS === 'android' ? { paddingTop: Math.max(insets.top, 14) } : null]}>
          <View style={styles.headerLeft}>
            <MapPin size={18} color="#2563EB" />
            <Text style={styles.headerTitle} numberOfLines={1}>
              {view === 'list' ? 'Alamat Tersimpan' : editingId ? 'Edit Alamat' : 'Tambah Alamat Baru'}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={20} color="#475569" />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: Math.max(insets.bottom, 20) + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          {view === 'list' ? (
            <>
              <TouchableOpacity style={styles.addBtn} onPress={openAddForm}>
                <Plus size={16} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Tambah Alamat Baru (Cari di Maps)</Text>
              </TouchableOpacity>

              {addresses.length === 0 ? (
                <View style={styles.emptyBox}>
                  <MapPin size={32} color="#CBD5E1" />
                  <Text style={styles.emptyTitle}>Belum ada alamat tersimpan</Text>
                  <Text style={styles.emptyDesc}>
                    Simpan alamat seperti Rumah, Kantor, atau Kos agar bisa dipilih cepat saat checkout.
                  </Text>
                </View>
              ) : (
                addresses.map((addr) => {
                  const isSelected = selectedAddressId === addr.id;
                  return (
                    <View
                      key={addr.id}
                      style={[styles.addrCard, isSelected && styles.addrCardSelected]}
                    >
                      <View style={styles.addrTopRow}>
                        <View style={styles.badgeRow}>
                          <View style={styles.labelBadge}>
                            <Text style={styles.labelBadgeText}>{addr.label}</Text>
                          </View>
                          {addr.isDefault && (
                            <View style={styles.defaultBadge}>
                              <Star size={10} color="#1D4ED8" />
                              <Text style={styles.defaultBadgeText}>Utama</Text>
                            </View>
                          )}
                        </View>

                        {onSelect && (
                          <TouchableOpacity
                            style={[styles.selectBtn, isSelected && styles.selectBtnActive]}
                            onPress={() => {
                              onSelect(addr);
                              onClose();
                            }}
                          >
                            <Text style={styles.selectBtnText}>
                              {isSelected ? 'Dipilih' : 'Pilih'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      <Text style={styles.recipientText}>
                        {addr.recipientName} ({addr.recipientPhone})
                      </Text>
                      <Text style={styles.addressText}>{addr.fullAddress}</Text>
                      {!!addr.detailNote && (
                        <Text style={styles.noteText}>Patokan: {addr.detailNote}</Text>
                      )}

                      <View style={styles.addrFooter}>
                        {addr.mapsUrl ? (
                          <TouchableOpacity
                            style={styles.mapsLink}
                            onPress={() => Linking.openURL(addr.mapsUrl!)}
                          >
                            <ExternalLink size={12} color="#2563EB" />
                            <Text style={styles.mapsLinkText}>Buka Google Maps</Text>
                          </TouchableOpacity>
                        ) : (
                          <View />
                        )}

                        <View style={styles.actionRow}>
                          {!addr.isDefault && (
                            <TouchableOpacity onPress={() => handleSetDefault(addr)}>
                              <Text style={styles.setDefaultText}>Jadikan Utama</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity onPress={() => openEditForm(addr)} style={styles.iconAction}>
                            <Edit2 size={15} color="#475569" />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDelete(addr)} style={styles.iconAction}>
                            <Trash2 size={15} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </>
          ) : (
            <View style={{ gap: 14 }}>
              <View style={styles.searchCard}>
                <Text style={styles.searchLabel}>Cari Lokasi / Tempat (Terhubung Maps)</Text>
                <View style={styles.searchInputRow}>
                  <Search size={16} color="#2563EB" />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Ketik nama tempat, misal: Wisma Dempo..."
                    placeholderTextColor="#94A3B8"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searching && <ActivityIndicator size="small" color="#2563EB" />}
                </View>

                {suggestions.length > 0 && (
                  <View style={styles.suggestionsBox}>
                    {suggestions.map((place) => (
                      <TouchableOpacity
                        key={place.id}
                        style={styles.suggestionItem}
                        onPress={() => handlePickSuggestion(place)}
                      >
                        <MapPin size={15} color="#2563EB" style={{ marginTop: 2 }} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.suggestionName}>{place.placeName}</Text>
                          <Text style={styles.suggestionAddr} numberOfLines={2}>
                            {place.fullAddress}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {latitude !== null && longitude !== null && (
                  <View style={styles.coordRow}>
                    <CheckCircle2 size={14} color="#059669" />
                    <Text style={styles.coordText}>
                      Koordinat: {latitude.toFixed(5)}, {longitude.toFixed(5)}
                    </Text>
                    {mapsUrl && (
                      <TouchableOpacity onPress={() => Linking.openURL(mapsUrl)}>
                        <Text style={styles.mapsLinkText}>Cek Maps</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Label Alamat</Text>
                <View style={styles.presetRow}>
                  {LABEL_PRESETS.map((preset) => (
                    <TouchableOpacity
                      key={preset}
                      style={[styles.presetPill, label === preset && styles.presetPillActive]}
                      onPress={() => setLabel(preset)}
                    >
                      <Text
                        style={[
                          styles.presetPillText,
                          label === preset && styles.presetPillTextActive,
                        ]}
                      >
                        {preset}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={styles.input}
                  value={label}
                  onChangeText={setLabel}
                  placeholder="Label alamat"
                />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Nama Penerima *</Text>
                <TextInput
                  style={styles.input}
                  value={recipientName}
                  onChangeText={setRecipientName}
                  placeholder="Nama lengkap penerima"
                />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>No. WhatsApp / HP *</Text>
                <TextInput
                  style={styles.input}
                  value={recipientPhone}
                  onChangeText={setRecipientPhone}
                  placeholder="081234567890"
                  keyboardType="phone-pad"
                />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Alamat Lengkap *</Text>
                <TextInput
                  style={[styles.input, { height: 84, textAlignVertical: 'top', paddingTop: 10 }]}
                  value={fullAddress}
                  onChangeText={setFullAddress}
                  placeholder="Jalan, Nomor, Kelurahan, Kota"
                  multiline
                />
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.fieldLabel}>Patokan / Detail (Opsional)</Text>
                <TextInput
                  style={styles.input}
                  value={detailNote}
                  onChangeText={setDetailNote}
                  placeholder="Contoh: Pagar hitam, Kamar 12"
                />
              </View>

              <TouchableOpacity
                style={styles.defaultToggle}
                onPress={() => setIsDefault(!isDefault)}
              >
                <View style={[styles.checkbox, isDefault && styles.checkboxActive]}>
                  {isDefault && <CheckCircle2 size={14} color="#FFFFFF" />}
                </View>
                <Text style={styles.defaultToggleText}>Jadikan sebagai alamat utama</Text>
              </TouchableOpacity>

              <View style={styles.formButtons}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setView('list')}>
                  <Text style={styles.cancelBtnText}>Kembali</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>Simpan Alamat</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, marginRight: 8 },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  closeBtn: { padding: 6, borderRadius: 10, backgroundColor: '#F1F5F9' },
  body: { padding: 16, gap: 12, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    paddingVertical: 13,
    borderRadius: 14,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  emptyBox: {
    alignItems: 'center',
    padding: 28,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#334155' },
  emptyDesc: { fontSize: 12, color: '#64748B', textAlign: 'center' },
  addrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  addrCardSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  addrTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, flex: 1, minWidth: 0, marginRight: 8 },
  labelBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  labelBadgeText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  defaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  defaultBadgeText: { fontSize: 10, fontWeight: '700', color: '#1D4ED8' },
  selectBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  selectBtnActive: { backgroundColor: '#059669' },
  selectBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  recipientText: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  addressText: { fontSize: 12, color: '#475569', lineHeight: 18 },
  noteText: { fontSize: 11, color: '#64748B' },
  addrFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  mapsLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mapsLinkText: { fontSize: 11, fontWeight: '700', color: '#2563EB' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  setDefaultText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  iconAction: { padding: 4 },
  searchCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    padding: 12,
    gap: 8,
  },
  searchLabel: { fontSize: 12, fontWeight: '700', color: '#1E3A8A' },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  suggestionsBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  suggestionItem: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  suggestionName: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  suggestionAddr: { fontSize: 11, color: '#64748B', marginTop: 2 },
  coordRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  coordText: { fontSize: 11, fontWeight: '600', color: '#065F46', flex: 1 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  presetPillActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  presetPillText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  presetPillTextActive: { color: '#FFFFFF' },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    fontSize: 13,
    color: '#0F172A',
  },
  defaultToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  defaultToggleText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  formButtons: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  saveBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});
