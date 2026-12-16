import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { apiService } from '../../services/api/apiService';

type CertificateStatus = 'active' | 'expiring_soon' | 'expired';

interface Certificate {
  id: string;
  certificateName: string;
  certificateType: string;
  issuingAuthority?: string;
  certificateNumber?: string;
  issuedDate?: string;
  expiryDate?: string;
  status: CertificateStatus;
}

const toCertificate = (raw: any): Certificate => ({
  id: String(raw?._id ?? ''),
  certificateName: raw?.certificateName || 'Certificate',
  certificateType: raw?.certificateType || '',
  issuingAuthority: raw?.issuingAuthority || undefined,
  certificateNumber: raw?.certificateNumber || undefined,
  issuedDate: raw?.issuedDate || undefined,
  expiryDate: raw?.expiryDate || undefined,
  status: raw?.status === 'expired' || raw?.status === 'expiring_soon' ? raw.status : 'active',
});

const CertificatesScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [certificates, setCertificates] = useState<Certificate[]>([]);

  useEffect(() => {
    fetchCertificates();
  }, []);

  const fetchCertificates = async () => {
    try {
      setError(null);
      const response = await apiService.getMyTrainingCertificates();
      const list = response?.data?.data;
      if (!response.success || !Array.isArray(list)) {
        setCertificates([]);
        setError('Could not load your certificates. Check your connection and try again.');
        return;
      }
      setCertificates(list.map(toCertificate));
    } catch (err) {
      console.error('Error fetching certificates:', err);
      setCertificates([]);
      setError('Could not load your certificates. Check your connection and try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchCertificates();
  };

  const handleContinue = () => {
    navigation.navigate('HRApprovalScreen' as never);
  };

  const expiredCount = certificates.filter(c => c.status === 'expired').length;

  const renderStatus = (status: CertificateStatus) => {
    if (status === 'expired') {
      return (
        <View style={[styles.statusBadge, styles.statusBadgeExpired]}>
          <Ionicons name="close-circle" size={16} color="#EF4444" />
          <Text style={styles.statusTextExpired}>Expired</Text>
        </View>
      );
    }
    if (status === 'expiring_soon') {
      return (
        <View style={[styles.statusBadge, styles.statusBadgeMissing]}>
          <Ionicons name="alert-circle" size={16} color="#F59E0B" />
          <Text style={styles.statusTextMissing}>Expiring soon</Text>
        </View>
      );
    }
    return (
      <View style={[styles.statusBadge, styles.statusBadgeActive]}>
        <Ionicons name="checkmark-circle" size={16} color="#10B981" />
        <Text style={styles.statusTextActive}>Active</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0ea3d8" />
          <Text style={styles.loadingText}>Loading certificates...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Certificates</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {!!error && (
          <View style={styles.warningBanner}>
            <Ionicons name="alert-circle" size={24} color="#EF4444" />
            <View style={styles.warningContent}>
              <Text style={styles.warningTitle}>Certificates not loaded</Text>
              <Text style={styles.warningText}>{error}</Text>
              <TouchableOpacity onPress={onRefresh}>
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!error && expiredCount > 0 && (
          <View style={styles.warningBanner}>
            <Ionicons name="alert-circle" size={24} color="#EF4444" />
            <View style={styles.warningContent}>
              <Text style={styles.warningTitle}>
                {expiredCount === 1 ? '1 certificate has expired' : `${expiredCount} certificates have expired`}
              </Text>
              <Text style={styles.warningText}>Contact HR to renew it.</Text>
            </View>
          </View>
        )}

        {!error && certificates.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="document-outline" size={48} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>No certificates yet</Text>
            <Text style={styles.emptyText}>Certificates that HR adds to your profile will show here.</Text>
          </View>
        )}

        {certificates.map((cert) => (
          <View key={cert.id} style={styles.certificateCard}>
            <View style={styles.certificateHeader}>
              <View style={[styles.verificationTypeBadge, { backgroundColor: '#0ea3d820' }]}>
                <Text style={[styles.verificationTypeText, { color: '#0ea3d8' }]}>
                  {cert.certificateType || 'Certificate'}
                </Text>
              </View>
              {renderStatus(cert.status)}
            </View>
            <Text style={styles.certificateName}>{cert.certificateName}</Text>
            {!!cert.issuingAuthority && (
              <Text style={styles.expiryDate}>Issued by: {cert.issuingAuthority}</Text>
            )}
            {!!cert.certificateNumber && (
              <Text style={styles.expiryDate}>No.: {cert.certificateNumber}</Text>
            )}
            {!!cert.issuedDate && (
              <Text style={styles.expiryDate}>Issued: {new Date(cert.issuedDate).toLocaleDateString()}</Text>
            )}
            <Text style={styles.expiryDate}>
              {cert.expiryDate ? `Expiry: ${new Date(cert.expiryDate).toLocaleDateString()}` : 'No expiry date'}
            </Text>
          </View>
        ))}

        {/* Continue Button */}
        <TouchableOpacity style={styles.continueButton} onPress={handleContinue}>
          <Text style={styles.continueButtonText}>Continue to HR Approval →</Text>
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
  },
  emptyText: {
    marginTop: 6,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  retryText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '700',
    color: '#0ea3d8',
  },
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: Platform.OS === 'android' ? 80 : 32,
    paddingTop: Platform.OS === 'android' ? 8 : 0,
  },
  warningBanner: {
    flexDirection: 'row',
    backgroundColor: '#FEE2E2',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  warningContent: {
    flex: 1,
    marginLeft: 12,
  },
  warningTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#991B1B',
    marginBottom: 4,
  },
  warningText: {
    fontSize: 14,
    color: '#991B1B',
    lineHeight: 20,
  },
  sectionHeader: {
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  certificateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  certificateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  verificationTypeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  verificationTypeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeActive: {
    backgroundColor: '#D1FAE5',
  },
  statusBadgeExpired: {
    backgroundColor: '#FEE2E2',
  },
  statusBadgeMissing: {
    backgroundColor: '#FEF3C7',
  },
  statusTextActive: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
  },
  statusTextExpired: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
  },
  statusTextMissing: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  certificateName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  expiryDate: {
    fontSize: 14,
    color: '#6B7280',
  },
  missingText: {
    fontSize: 14,
    color: '#F59E0B',
    fontStyle: 'italic',
  },
  continueButton: {
    backgroundColor: '#0ea3d8',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  continueButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  continueButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bottomSpacer: {
    height: 16,
  },
});

export default CertificatesScreen;

