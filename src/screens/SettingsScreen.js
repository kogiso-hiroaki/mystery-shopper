import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { loadSettings, saveSettings, loadProjects } from '../utils/storage';
import { rescheduleAllNotifications } from '../utils/notifications';
import { COLORS } from '../constants';
import { Settings, Bell, Clock, Save } from 'lucide-react-native';

const parseTime = (timeStr) => {
  const parts = timeStr.split(':');
  return {
    hour: parts[0] || '',
    minute: parts[1] || '',
  };
};

const isValidTime = (hour, minute) => {
  const h = parseInt(hour, 10);
  const m = parseInt(minute, 10);
  if (isNaN(h) || isNaN(m)) return false;
  if (h < 0 || h > 23) return false;
  if (m < 0 || m > 59) return false;
  return true;
};

const padTime = (value) => {
  const num = parseInt(value, 10);
  return num < 10 ? `0${num}` : `${num}`;
};

export default function SettingsScreen() {
  const [prevDayHour, setPrevDayHour] = useState('20');
  const [prevDayMinute, setPrevDayMinute] = useState('00');
  const [sameDayHour, setSameDayHour] = useState('09');
  const [sameDayMinute, setSameDayMinute] = useState('00');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      const settings = await loadSettings();
      const prev = parseTime(settings.notifyTimePrevDay);
      const same = parseTime(settings.notifyTimeSameDay);
      setPrevDayHour(prev.hour);
      setPrevDayMinute(prev.minute);
      setSameDayHour(same.hour);
      setSameDayMinute(same.minute);
    };
    load();
  }, []);

  const handleSave = async () => {
    if (!isValidTime(prevDayHour, prevDayMinute)) {
      Alert.alert('入力エラー', '前日通知時刻が正しくありません。\n時間は0〜23、分は0〜59で入力してください。');
      return;
    }
    if (!isValidTime(sameDayHour, sameDayMinute)) {
      Alert.alert('入力エラー', '当日通知時刻が正しくありません。\n時間は0〜23、分は0〜59で入力してください。');
      return;
    }

    setIsSaving(true);

    try {
      const newSettings = {
        notifyTimePrevDay: `${padTime(prevDayHour)}:${padTime(prevDayMinute)}`,
        notifyTimeSameDay: `${padTime(sameDayHour)}:${padTime(sameDayMinute)}`,
      };

      await saveSettings(newSettings);

      const projects = await loadProjects();
      await rescheduleAllNotifications(projects, newSettings);

      Alert.alert('保存完了', '通知設定を保存しました。\nすべての通知スケジュールが更新されました。');
    } catch (e) {
      console.error('Failed to save settings:', e);
      Alert.alert('エラー', '設定の保存に失敗しました。もう一度お試しください。');
    } finally {
      setIsSaving(false);
    }
  };

  const renderTimeInput = (label, hour, setHour, minute, setMinute) => (
    <View style={styles.timeCard}>
      <View style={styles.timeHeader}>
        <Clock size={18} color={COLORS.primary} />
        <Text style={styles.timeLabel}>{label}</Text>
      </View>
      <View style={styles.timeInputRow}>
        <TextInput
          style={styles.timeInput}
          value={hour}
          onChangeText={setHour}
          keyboardType="number-pad"
          maxLength={2}
          placeholder="00"
          placeholderTextColor={COLORS.border}
          selectTextOnFocus
        />
        <Text style={styles.timeSeparator}>:</Text>
        <TextInput
          style={styles.timeInput}
          value={minute}
          onChangeText={setMinute}
          keyboardType="number-pad"
          maxLength={2}
          placeholder="00"
          placeholderTextColor={COLORS.border}
          selectTextOnFocus
        />
      </View>
      <Text style={styles.timeHint}>時間 (0-23) : 分 (0-59)</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Settings size={22} color={COLORS.card} />
        <Text style={styles.headerTitle}>設定</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Bell size={20} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>通知時刻設定</Text>
          </View>

          <View style={styles.infoBox}>
            <Text style={styles.infoText}>
              開始日・中間報告日・終了日の前日と当日に通知されます
            </Text>
            <Text style={styles.infoTextFixed}>
              解約期限の通知は前日22:00に固定です
            </Text>
          </View>

          {renderTimeInput(
            '前日通知時刻',
            prevDayHour,
            setPrevDayHour,
            prevDayMinute,
            setPrevDayMinute
          )}

          {renderTimeInput(
            '当日通知時刻',
            sameDayHour,
            setSameDayHour,
            sameDayMinute,
            setSameDayMinute
          )}
        </View>

        <TouchableOpacity
          style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
          onPress={handleSave}
          activeOpacity={0.7}
          disabled={isSaving}
        >
          <Save size={20} color={COLORS.card} />
          <Text style={styles.saveButtonText}>
            {isSaving ? '保存中...' : '保存'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: COLORS.primary,
    gap: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.card,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  infoBox: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primaryLight,
  },
  infoText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 6,
  },
  infoTextFixed: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  timeCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  timeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 8,
  },
  timeLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  timeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  timeInput: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    width: 80,
  },
  timeSeparator: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
  },
  timeHint: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: COLORS.card,
    fontSize: 17,
    fontWeight: '700',
  },
});
