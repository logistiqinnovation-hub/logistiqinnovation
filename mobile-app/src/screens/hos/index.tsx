import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    RefreshControl,
} from 'react-native';
import { apiService } from '../../services/api/apiService';
import {
    DutyEntry,
    DutyStatus,
    HosSummary,
    DayTotals,
    HOS_RULES,
    STALE_AFTER_MS,
    normalizeEntries,
    computeHos,
    dailyTotals,
    formatHours,
} from '../../utils/hosCalculator';

const UNAVAILABLE_MESSAGE = 'Hours not available — check your ELD device';

const STATUS_LABELS: Record<DutyStatus, string> = {
    OffDuty: 'OFF DUTY',
    OnDuty: 'ON DUTY',
    Driving: 'DRIVING',
};

const STATUS_COLORS: Record<DutyStatus, string> = {
    OffDuty: '#ff5722',
    OnDuty: '#4caf50',
    Driving: '#2196f3',
};

const formatAge = (ms: number) => {
    const min = Math.round(ms / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min} min ago`;
    const h = Math.floor(min / 60);
    return `${h} h ${min % 60} min ago`;
};

const HoursOfService = () => {
    const [activeTab, setActiveTab] = useState<'main' | 'recap' | 'exemption'>('main');
    const [currentTime, setCurrentTime] = useState(new Date());
    const [entries, setEntries] = useState<DutyEntry[]>([]);
    const [summary, setSummary] = useState<HosSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [malfunction, setMalfunction] = useState<string | null>(null);

    const loadLogs = useCallback(async () => {
        try {
            setLoadError(null);
            const response = await apiService.getHosLogs(HOS_RULES.cycleDays);
            const payload = response?.data?.data;
            if (!response.success || !payload || !Array.isArray(payload.logs)) {
                setEntries([]);
                setSummary(null);
                setLoadError(response?.error || 'Could not load hours from the server.');
                return;
            }
            const rawEntries = payload.logs.flatMap((log: any) => (Array.isArray(log?.entries) ? log.entries : []));
            const normalized = normalizeEntries(rawEntries);
            setEntries(normalized);
            setSummary(computeHos(normalized, Date.now()));
            const flagged = payload.logs.filter((log: any) => log?.eldMalfunction).pop();
            setMalfunction(flagged ? (flagged.eldMalfunctionType || 'ELD malfunction recorded') : null);
        } catch (error: any) {
            setEntries([]);
            setSummary(null);
            setLoadError(error?.message || 'Could not load hours from the server.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadLogs();
    }, [loadLogs]);

    // Clock and remaining time move every minute; recompute from the same logs.
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
            setSummary(entries.length ? computeHos(entries, Date.now()) : null);
        }, 60000);
        return () => clearInterval(timer);
    }, [entries]);

    // Refresh the logs from the server every 5 minutes while the screen is open.
    useEffect(() => {
        const poll = setInterval(loadLogs, 5 * 60000);
        return () => clearInterval(poll);
    }, [loadLogs]);

    const onRefresh = () => {
        setRefreshing(true);
        loadLogs();
    };

    const renderTabs = () => (
        <View style={styles.tabContainer}>
            <TouchableOpacity
                style={[styles.tab, activeTab === 'main' && styles.activeTab]}
                onPress={() => setActiveTab('main')}
            >
                <Text style={[styles.tabText, activeTab === 'main' && styles.activeTabText]}>
                    Hours of Service
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                style={[styles.tab, activeTab === 'recap' && styles.activeTab]}
                onPress={() => setActiveTab('recap')}
            >
                <Text style={[styles.tabText, activeTab === 'recap' && styles.activeTabText]}>
                    Cycle Recap
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                style={[styles.tab, activeTab === 'exemption' && styles.activeTab]}
                onPress={() => setActiveTab('exemption')}
            >
                <Text style={[styles.tabText, activeTab === 'exemption' && styles.activeTabText]}>
                    Exemptions
                </Text>
            </TouchableOpacity>
        </View>
    );

    const renderUnavailable = (detail?: string) => (
        <View style={styles.unavailableCard}>
            <Text style={styles.unavailableTitle}>{UNAVAILABLE_MESSAGE}</Text>
            {!!detail && <Text style={styles.unavailableText}>{detail}</Text>}
            <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
                <Text style={styles.retryButtonText}>Try again</Text>
            </TouchableOpacity>
        </View>
    );

    const renderTimeRow = (label: string, value: number | null, highlight = false) => (
        <View style={[styles.timeRow, highlight && styles.highlightRow]}>
            <Text style={styles.timeLabel}>{label}</Text>
            <Text style={highlight ? styles.highlightTimeValue : styles.timeValue}>{formatHours(value)}</Text>
        </View>
    );

    const renderMainContent = () => {
        if (loadError) return renderUnavailable(loadError);
        if (!summary) {
            return renderUnavailable('No duty-status logs from your ELD in the last 24 hours.');
        }
        const stale = summary.dataAgeMs > STALE_AFTER_MS;
        const anyUnknown = summary.availableNowH === null;

        return (
            <>
                <View style={styles.toggleContainer}>
                    <View style={styles.toggleRow}>
                        <Text style={styles.toggleLabel}>Current duty status</Text>
                        <View style={[styles.statusPill, { backgroundColor: STATUS_COLORS[summary.currentStatus] }]}>
                            <Text style={styles.statusPillText}>{STATUS_LABELS[summary.currentStatus]}</Text>
                        </View>
                    </View>
                    <Text style={styles.infoNote}>
                        Last ELD update {formatAge(summary.dataAgeMs)} ({new Date(summary.asOf).toLocaleString()}).
                        Change your duty status on your ELD device.
                    </Text>
                </View>

                {stale && (
                    <View style={styles.warningCard}>
                        <Text style={styles.warningText}>
                            ELD data is more than 2 hours old. These hours may be out of date — check your ELD device.
                        </Text>
                    </View>
                )}

                {!!malfunction && (
                    <View style={styles.warningCard}>
                        <Text style={styles.warningText}>ELD malfunction on record: {malfunction}. Use your paper logs.</Text>
                    </View>
                )}

                <View style={styles.propertyCard}>
                    <Text style={styles.propertyText}>
                        US property-carrying: {HOS_RULES.drivingLimitH} h driving / {HOS_RULES.windowH} h window / {HOS_RULES.cycleH} h in {HOS_RULES.cycleDays} days
                    </Text>
                </View>

                <View style={styles.timeContainer}>
                    <Text style={styles.sectionTitle}>Hours of Service</Text>
                    {renderTimeRow('Break Due In (30 min)', summary.breakDueInH)}
                    {renderTimeRow('Driving Used (shift)', summary.drivingUsedH)}
                    {renderTimeRow('Driving Left', summary.drivingLeftH)}
                    {renderTimeRow('14-Hour Window Left', summary.windowLeftH)}
                    {renderTimeRow(`Cycle Used (${HOS_RULES.cycleDays} days)`, summary.cycleUsedH)}
                    {renderTimeRow('Cycle Left', summary.cycleLeftH)}
                    {renderTimeRow('Available Driving Now', summary.availableNowH, true)}
                </View>

                {anyUnknown && (
                    <View style={styles.unavailableCard}>
                        <Text style={styles.unavailableTitle}>{UNAVAILABLE_MESSAGE}</Text>
                        {summary.notes.map((note, i) => (
                            <Text key={i} style={styles.unavailableText}>{note}</Text>
                        ))}
                    </View>
                )}

                <Text style={styles.disclaimer}>
                    Calculated from the logs your ELD sent to the office. Your ELD device is the official record of duty status.
                </Text>
            </>
        );
    };

    const renderDayReportCard = (day: DayTotals) => {
        const date = new Date(day.dayStart);
        return (
            <View key={day.dayStart} style={styles.dayReportCard}>
                <View style={styles.dayHeader}>
                    <Text style={styles.dayName}>{date.toLocaleDateString(undefined, { weekday: 'long' })}</Text>
                    <Text style={styles.dayDate}>{date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
                    <View style={[styles.statusBadge, day.hasData ? styles.completeBadge : styles.offBadge]}>
                        <Text style={styles.statusText}>{day.hasData ? 'Logged' : 'No ELD data'}</Text>
                    </View>
                </View>
                <View style={styles.dayDetails}>
                    <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>On-Duty Time:</Text>
                        <Text style={styles.detailValue}>{day.hasData ? formatHours(day.onDutyH) : '—'}</Text>
                    </View>
                    <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Drive Time:</Text>
                        <Text style={styles.detailValue}>{day.hasData ? formatHours(day.drivingH) : '—'}</Text>
                    </View>
                </View>
            </View>
        );
    };

    const renderCycleRecap = () => {
        if (loadError) return renderUnavailable(loadError);
        if (!entries.length) return renderUnavailable(`No duty-status logs from your ELD in the last ${HOS_RULES.cycleDays} days.`);

        const days = dailyTotals(entries, HOS_RULES.cycleDays, currentTime.getTime());
        const totalOnDuty = days.reduce((sum, d) => sum + d.onDutyH, 0);
        const totalDrive = days.reduce((sum, d) => sum + d.drivingH, 0);
        const first = new Date(days[0].dayStart);
        const last = new Date(days[days.length - 1].dayStart);
        const missingDays = days.some(d => !d.hasData);

        return (
            <View style={styles.recapContainer}>
                <Text style={styles.recapTitle}>{HOS_RULES.cycleDays}-Day Cycle Report</Text>
                <Text style={styles.recapSubtitle}>
                    {first.toLocaleDateString()} – {last.toLocaleDateString()}
                </Text>

                <View style={styles.summaryContainer}>
                    <View style={styles.summaryItem}>
                        <Text style={styles.summaryLabel}>Logged On-Duty</Text>
                        <Text style={styles.summaryValue}>{formatHours(totalOnDuty)}</Text>
                    </View>
                    <View style={styles.summaryItem}>
                        <Text style={styles.summaryLabel}>Logged Drive Time</Text>
                        <Text style={styles.summaryValue}>{formatHours(totalDrive)}</Text>
                    </View>
                </View>

                {missingDays && (
                    <Text style={styles.infoNote}>
                        Some days have no ELD data, so totals may be incomplete. Check your ELD device.
                    </Text>
                )}

                <Text style={styles.sectionHeader}>Daily Reports</Text>
                {days.slice().reverse().map(renderDayReportCard)}
            </View>
        );
    };

    const renderExemption = (name: string, description: string) => (
        <View style={styles.exemptionCard}>
            <View style={styles.exemptionHeader}>
                <Text style={styles.exemptionName}>{name}</Text>
            </View>
            <Text style={styles.exemptionDescription}>{description}</Text>
        </View>
    );

    const renderExemptions = () => (
        <View style={styles.exemptionsContainer}>
            <Text style={styles.exemptionsTitle}>HOS Exemptions</Text>
            <Text style={styles.exemptionsSubtitle}>
                Exemptions are claimed and annotated on your ELD device, not in this app. The hours shown here do not include any exemption.
            </Text>
            {renderExemption(
                'Adverse Driving Conditions',
                'Up to 2 extra hours of driving (and window) when unexpected snow, sleet, fog or other conditions were not known at dispatch.'
            )}
            {renderExemption(
                '150 Air-Mile Short-Haul',
                'Drivers who stay within 150 air miles and return to their work reporting location within 14 hours may be exempt from ELD and the 30-minute break.'
            )}
            {renderExemption(
                '16-Hour Short-Haul',
                'Once every 7 days (or after a 34-hour restart), the 14-hour window can be extended to 16 hours if the driver returns to the work reporting location.'
            )}
        </View>
    );

    const renderContent = () => {
        if (loading) {
            return (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#3498db" />
                    <Text style={styles.loadingText}>Loading hours from your ELD logs...</Text>
                </View>
            );
        }
        switch (activeTab) {
            case 'recap':
                return renderCycleRecap();
            case 'exemption':
                return renderExemptions();
            default:
                return renderMainContent();
        }
    };

    return (
        <ScrollView
            style={styles.container}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.contentContainer}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
            <View style={styles.header}>
                <Text style={styles.headerText}>Hours of Service Management</Text>
                <Text style={styles.headerSubText}>
                    {currentTime.toLocaleDateString()} • {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
            </View>

            {renderTabs()}
            {renderContent()}
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    loadingContainer: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
        color: '#7f8c8d',
    },
    statusPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
    },
    statusPillText: {
        color: 'white',
        fontSize: 13,
        fontWeight: '700',
    },
    infoNote: {
        fontSize: 12,
        color: '#7f8c8d',
        paddingHorizontal: 20,
        paddingTop: 10,
        lineHeight: 17,
    },
    warningCard: {
        backgroundColor: '#fff3cd',
        borderRadius: 12,
        padding: 14,
        marginBottom: 16,
        borderLeftWidth: 4,
        borderLeftColor: '#f39c12',
    },
    warningText: {
        fontSize: 13,
        color: '#7a5b00',
        fontWeight: '600',
        lineHeight: 18,
    },
    unavailableCard: {
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 20,
        marginBottom: 20,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#f5c6cb',
    },
    unavailableTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#c0392b',
        textAlign: 'center',
        marginBottom: 8,
    },
    unavailableText: {
        fontSize: 13,
        color: '#7f8c8d',
        textAlign: 'center',
        lineHeight: 18,
        marginBottom: 4,
    },
    retryButton: {
        marginTop: 12,
        backgroundColor: '#3498db',
        paddingHorizontal: 18,
        paddingVertical: 8,
        borderRadius: 20,
    },
    retryButtonText: {
        color: 'white',
        fontSize: 13,
        fontWeight: '600',
    },
    disclaimer: {
        fontSize: 11,
        color: '#95a5a6',
        textAlign: 'center',
        marginBottom: 10,
        lineHeight: 16,
    },
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    contentContainer: {
        paddingHorizontal: 16,
        paddingTop: 20,
        paddingBottom: 30,
    },
    header: {
        backgroundColor: '#906AD1',
        paddingVertical: 20,
        paddingHorizontal: 20,
        borderRadius: 12,
        marginBottom: 20,
        alignItems: 'center',
    },
    headerText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 5,
    },
    headerSubText: {
        color: '#bdc3c7',
        fontSize: 14,
        fontWeight: '400',
    },
    tabContainer: {
        flexDirection: 'row',
        backgroundColor: 'white',
        borderRadius: 12,
        marginBottom: 20,
        padding: 4,
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    tab: {
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 8,
        borderRadius: 8,
        alignItems: 'center',
    },
    activeTab: {
        backgroundColor: '#3498db',
    },
    tabText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#7f8c8d',
        textAlign: 'center',
    },
    activeTabText: {
        color: 'white',
    },
    toggleContainer: {
        backgroundColor: 'white',
        borderRadius: 12,
        marginBottom: 20,
        paddingVertical: 15,
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    toggleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#ecf0f1',
    },
    toggleLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: '#2c3e50',
        flex: 1,
    },
    largeSwitch: {
        transform: [{ scaleX: 1.2 }, { scaleY: 1.2 }],
    },
    propertyCard: {
        backgroundColor: '#906AD1',
        paddingVertical: 15,
        paddingHorizontal: 20,
        borderRadius: 12,
        marginBottom: 20,
        elevation: 2,
    },
    propertyText: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'center',
    },
    timeContainer: {
        backgroundColor: 'white',
        borderRadius: 12,
        marginBottom: 20,
        paddingVertical: 15,
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#2c3e50',
        paddingHorizontal: 20,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#ecf0f1',
        marginBottom: 10,
    },
    timeRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    highlightRow: {
        backgroundColor: '#e8f5e8',
        marginHorizontal: 10,
        borderRadius: 8,
        marginTop: 10,
    },
    timeLabel: {
        fontSize: 14,
        color: '#7f8c8d',
        fontWeight: '500',
    },
    timeValue: {
        fontSize: 15,
        color: '#2c3e50',
        fontWeight: '700',
    },
    highlightTimeValue: {
        fontSize: 15,
        color: '#27ae60',
        fontWeight: '700',
    },
    // Cycle Recap Styles - Fixed scrolling
    recapContainer: {
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 20,
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        flex: 1,
    },
    recapTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#2c3e50',
        marginBottom: 5,
    },
    recapSubtitle: {
        fontSize: 14,
        color: '#7f8c8d',
        marginBottom: 20,
    },
    summaryContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#ecf0f1',
    },
    summaryItem: {
        alignItems: 'center',
    },
    summaryLabel: {
        fontSize: 12,
        color: '#7f8c8d',
        marginBottom: 5,
        textAlign: 'center',
    },
    summaryValue: {
        fontSize: 16,
        fontWeight: '700',
        color: '#2c3e50',
    },
    // Section headers
    sectionHeader: {
        fontSize: 16,
        fontWeight: '600',
        color: '#2c3e50',
        marginBottom: 15,
        marginTop: 10,
    },
    dayReportCard: {
        backgroundColor: '#f8f9fa',
        borderRadius: 8,
        padding: 15,
        marginBottom: 10,
        borderLeftWidth: 4,
        borderLeftColor: '#3498db',
    },
    dayHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    dayName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#2c3e50',
    },
    dayDate: {
        fontSize: 14,
        color: '#7f8c8d',
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 12,
    },
    completeBadge: {
        backgroundColor: '#d5f5d5',
    },
    partialBadge: {
        backgroundColor: '#fff3cd',
    },
    offBadge: {
        backgroundColor: '#f8d7da',
    },
    statusText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#2c3e50',
    },
    dayDetails: {
        gap: 5,
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    detailLabel: {
        fontSize: 13,
        color: '#7f8c8d',
    },
    detailValue: {
        fontSize: 13,
        fontWeight: '600',
        color: '#2c3e50',
    },
    // Exemptions Styles
    exemptionsContainer: {
        gap: 15,
    },
    exemptionsTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#2c3e50',
        marginBottom: 5,
    },
    exemptionsSubtitle: {
        fontSize: 14,
        color: '#7f8c8d',
        marginBottom: 15,
    },
    exemptionCard: {
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 15,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    exemptionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    exemptionName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#2c3e50',
        flex: 1,
    },
    exemptionTime: {
        fontSize: 14,
        fontWeight: '700',
        color: '#e74c3c',
        backgroundColor: '#fdeaea',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 12,
    },
    exemptionDescription: {
        fontSize: 13,
        color: '#7f8c8d',
        lineHeight: 18,
        marginBottom: 15,
    },
    exemptionActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    applyButton: {
        backgroundColor: '#27ae60',
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 20,
    },
    appliedButton: {
        backgroundColor: '#95a5a6',
    },
    applyButtonText: {
        color: 'white',
        fontSize: 12,
        fontWeight: '600',
    },
    appliedButtonText: {
        color: 'white',
        fontSize: 12,
        fontWeight: '600',
    },
    exemptionNote: {
        fontSize: 11,
        color: '#7f8c8d',
        flex: 1,
        textAlign: 'right',
        marginLeft: 10,
    },
    exemptionHistory: {
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 15,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    historyTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#2c3e50',
        marginBottom: 10,
    },
    historyItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#ecf0f1',
    },
    historyDate: {
        fontSize: 12,
        color: '#7f8c8d',
        width: 80,
    },
    historyType: {
        fontSize: 12,
        color: '#2c3e50',
        flex: 1,
        fontWeight: '500',
    },
    historyDuration: {
        fontSize: 12,
        color: '#e74c3c',
        fontWeight: '600',
    },
});

export default HoursOfService;