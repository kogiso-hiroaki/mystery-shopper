import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ScrollView,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { parseISO, isValid } from 'date-fns';
import { loadProjects, saveProjects, loadSettings } from '../utils/storage';
import { scheduleProjectNotifications } from '../utils/notifications';
import { COLORS } from '../constants';
import {
  PlusCircle,
  Calendar,
  DollarSign,
  FileText,
  Scissors,
} from 'lucide-react-native';

const generateId = () =>
  Date.now().toString(36) + Math.random().toString(36).substr(2);

const isValidDate = (str) => {
  if (!str) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const parsed = parseISO(str);
  return isValid(parsed);
};

export default function AddScreen() {
  const navigation = useNavigation();

  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [midReportDate, setMidReportDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reward, setReward] = useState('');
  const [hasCancellation, setHasCancellation] = useState(false);
  const [cancellationDeadline, setCancellationDeadline] = useState('');
  const [cancellationTarget, setCancellationTarget] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    if (!title.trim()) {
      Alert.alert('入力エラー', '案件名を入力してください。');
      return false;
    }
    if (!isValidDate(startDate)) {
      Alert.alert('入力エラー', '開始日を正しい形式（YYYY-MM-DD）で入力してください。');
      return false;
    }
    if (!isValidDate(midReportDate)) {
      Alert.alert('入力エラー', '中間報告日を正しい形式（YYYY-MM-DD）で入力してください。');
      return false;
    }
    if (!isValidDate(endDate)) {
      Alert.alert('入力エラー', '終了日を正しい形式（YYYY-MM-DD）で入力してください。');
      return false;
    }
    if (!reward.trim() || isNaN(Number(reward))) {
      Alert.alert('入力エラー', '報酬を数値で入力してください。');
      return false;
    }
    if (hasCancellation) {
      if (!isValidDate(cancellationDeadline)) {
        Alert.alert('入力エラー', '解約期限日を正しい形式（YYYY-MM-DD）で入力してください。');
        return false;
      }
      if (!cancellationTarget.trim()) {
        Alert.alert('入力エラー', '解約対象サービスを入力してください。');
        return false;
      }
    }

    // 日付の前後関係チェック
    const start = parseISO(startDate);
    const mid = parseISO(midReportDate);
    const end = parseISO(endDate);
    if (mid < start) {
      Alert.alert('入力エラー', '中間報告日は開始日以降にしてください。');
      return false;
    }
    if (end < mid) {
      Alert.alert('入力エラー', '終了日は中間報告日以降にしてください。');
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      const project = {
        id: generateId(),
        title: title.trim(),
        startDate,
        midReportDate,
        endDate,
        reward: Number(reward),
        hasCancellation,
        cancellationDeadline: hasCancellation ? cancellationDeadline : null,
        cancellationTarget: hasCancellation ? cancellationTarget.trim() : null,
        status: 'active',
        createdAt: new Date().toISOString(),
      };

      const projects = await loadProjects();
      projects.push(project);
      await saveProjects(projects);

      const settings = await loadSettings();
      await scheduleProjectNotifications(project, settings);

      Alert.alert('登録完了', `「${project.title}」を登録しました。`, [
        {
          text: 'OK',
          onPress: () => {
            resetForm();
            navigation.navigate('ホーム');
          },
        },
      ]);
    } catch (error) {
      console.error('Failed to save project:', error);
      Alert.alert('エラー', '保存に失敗しました。もう一度お試しください。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setStartDate('');
    setMidReportDate('');
    setEndDate('');
    setReward('');
    setHasCancellation(false);
    setCancellationDeadline('');
    setCancellationTarget('');
  };

  const renderDateInput = (label, value, onChangeText, icon) => (
    <View style={styles.fieldContainer}>
      <View style={styles.labelRow}>
        {icon}
        <Text style={styles.label}>{label}</Text>
      </View>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder="2026-03-15"
        placeholderTextColor={COLORS.textSecondary}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      <Text style={styles.hint}>YYYY-MM-DD 形式で入力</Text>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.screenTitle}>新規案件登録</Text>

        {/* 案件名 */}
        <View style={styles.fieldContainer}>
          <View style={styles.labelRow}>
            <FileText size={18} color={COLORS.primary} />
            <Text style={styles.label}>案件名</Text>
            <Text style={styles.required}>必須</Text>
          </View>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="例：○○レストラン覆面調査"
            placeholderTextColor={COLORS.textSecondary}
          />
        </View>

        {/* 開始日 */}
        {renderDateInput(
          '開始日',
          startDate,
          setStartDate,
          <Calendar size={18} color={COLORS.primary} />
        )}

        {/* 中間報告日 */}
        {renderDateInput(
          '中間報告日',
          midReportDate,
          setMidReportDate,
          <Calendar size={18} color={COLORS.warning} />
        )}

        {/* 終了日 */}
        {renderDateInput(
          '終了日',
          endDate,
          setEndDate,
          <Calendar size={18} color={COLORS.danger} />
        )}

        {/* 報酬 */}
        <View style={styles.fieldContainer}>
          <View style={styles.labelRow}>
            <DollarSign size={18} color={COLORS.success} />
            <Text style={styles.label}>報酬（円）</Text>
            <Text style={styles.required}>必須</Text>
          </View>
          <TextInput
            style={styles.input}
            value={reward}
            onChangeText={setReward}
            placeholder="例：5000"
            placeholderTextColor={COLORS.textSecondary}
            keyboardType="numeric"
          />
        </View>

        {/* 解約トグル */}
        <View style={styles.cancellationToggle}>
          <View style={styles.labelRow}>
            <Scissors size={18} color={COLORS.danger} />
            <Text style={styles.label}>解約が必要な案件</Text>
          </View>
          <Switch
            value={hasCancellation}
            onValueChange={setHasCancellation}
            trackColor={{ false: COLORS.border, true: COLORS.primaryLight }}
            thumbColor={hasCancellation ? COLORS.primary : '#f4f3f4'}
          />
        </View>

        {/* 解約関連フィールド */}
        {hasCancellation && (
          <View style={styles.cancellationSection}>
            {renderDateInput(
              '解約期限日',
              cancellationDeadline,
              setCancellationDeadline,
              <Scissors size={18} color={COLORS.danger} />
            )}

            <View style={styles.fieldContainer}>
              <View style={styles.labelRow}>
                <Scissors size={18} color={COLORS.danger} />
                <Text style={styles.label}>解約対象サービス</Text>
                <Text style={styles.required}>必須</Text>
              </View>
              <TextInput
                style={styles.input}
                value={cancellationTarget}
                onChangeText={setCancellationTarget}
                placeholder="例：○○サブスクリプション"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
          </View>
        )}

        {/* 登録ボタン */}
        <TouchableOpacity
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          activeOpacity={0.8}
        >
          <PlusCircle size={22} color="#FFFFFF" />
          <Text style={styles.submitButtonText}>
            {isSubmitting ? '登録中...' : '案件を登録する'}
          </Text>
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    padding: 20,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 24,
  },
  fieldContainer: {
    marginBottom: 20,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  required: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.danger,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
    marginLeft: 4,
  },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.text,
  },
  hint: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginLeft: 2,
  },
  cancellationToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 20,
  },
  cancellationSection: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
    marginTop: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bottomSpacer: {
    height: 40,
  },
});
