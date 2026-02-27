import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import ConfettiCannon from 'react-native-confetti-cannon';
import {
  ClipboardList,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Calendar,
  DollarSign,
} from 'lucide-react-native';
import { format, parseISO, differenceInDays } from 'date-fns';
import { ja } from 'date-fns/locale';
import { loadProjects, saveProjects } from '../utils/storage';
import { COLORS } from '../constants';

const formatDate = (dateStr) => {
  if (!dateStr) return null;
  return format(parseISO(dateStr), 'M/d (EEE)', { locale: ja });
};

const sortByDeadline = (projects) => {
  const now = new Date();
  return [...projects].sort((a, b) => {
    const deadlineA = a.cancellationDeadline
      ? parseISO(a.cancellationDeadline)
      : parseISO(a.endDate);
    const deadlineB = b.cancellationDeadline
      ? parseISO(b.cancellationDeadline)
      : parseISO(b.endDate);
    return deadlineA - deadlineB;
  });
};

const isDeadlineWithin3Days = (dateStr) => {
  if (!dateStr) return false;
  const days = differenceInDays(parseISO(dateStr), new Date());
  return days >= 0 && days <= 3;
};

export default function HomeScreen() {
  const [projects, setProjects] = useState([]);
  const confettiRef = useRef(null);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const load = async () => {
        const all = await loadProjects();
        if (isActive) {
          const active = all.filter((p) => p.status === 'active');
          setProjects(sortByDeadline(active));
        }
      };
      load();
      return () => {
        isActive = false;
      };
    }, [])
  );

  const updateProjectStatus = async (projectId, newStatus) => {
    const all = await loadProjects();
    const updated = all.map((p) =>
      p.id === projectId ? { ...p, status: newStatus } : p
    );
    await saveProjects(updated);
    const active = updated.filter((p) => p.status === 'active');
    setProjects(sortByDeadline(active));
  };

  const handleComplete = (project) => {
    if (!project.cancellationDone && project.cancellationDeadline) {
      Alert.alert('確認', '解約はお済みですか？', [
        {
          text: 'まだ',
          style: 'cancel',
        },
        {
          text: 'はい',
          onPress: () => celebrateAndComplete(project),
        },
      ]);
    } else {
      celebrateAndComplete(project);
    }
  };

  const celebrateAndComplete = (project) => {
    if (confettiRef.current) {
      confettiRef.current.start();
    }
    setTimeout(() => {
      Alert.alert('🎉 おめでとうございます！', `${project.reward}円ゲット！`, [
        {
          text: 'やったー！',
          onPress: () => updateProjectStatus(project.id, 'completed'),
        },
      ]);
    }, 500);
  };

  const handleCancel = (project) => {
    Alert.alert(
      'キャンセル確認',
      `「${project.title}」をキャンセルしますか？`,
      [
        { text: '戻る', style: 'cancel' },
        {
          text: 'キャンセルする',
          style: 'destructive',
          onPress: () => updateProjectStatus(project.id, 'cancelled'),
        },
      ]
    );
  };

  const renderProjectCard = ({ item }) => {
    const deadlineWarning = isDeadlineWithin3Days(item.cancellationDeadline);

    return (
      <View
        style={[
          styles.card,
          deadlineWarning && styles.cardDanger,
        ]}
      >
        {deadlineWarning && (
          <View style={styles.warningBanner}>
            <AlertTriangle size={16} color={COLORS.card} />
            <Text style={styles.warningText}>
              解約期限が近づいています！
            </Text>
          </View>
        )}

        <Text style={styles.cardTitle}>{item.title}</Text>

        <View style={styles.dateSection}>
          <Calendar size={14} color={COLORS.textSecondary} />
          <Text style={styles.dateLabel}>開始:</Text>
          <Text style={styles.dateValue}>{formatDate(item.startDate)}</Text>
        </View>

        {item.midReportDate && (
          <View style={styles.dateSection}>
            <Calendar size={14} color={COLORS.textSecondary} />
            <Text style={styles.dateLabel}>中間報告:</Text>
            <Text style={styles.dateValue}>
              {formatDate(item.midReportDate)}
            </Text>
          </View>
        )}

        <View style={styles.dateSection}>
          <Calendar size={14} color={COLORS.textSecondary} />
          <Text style={styles.dateLabel}>終了:</Text>
          <Text style={styles.dateValue}>{formatDate(item.endDate)}</Text>
        </View>

        {item.cancellationDeadline && (
          <View style={styles.dateSection}>
            <AlertTriangle
              size={14}
              color={deadlineWarning ? COLORS.danger : COLORS.warning}
            />
            <Text
              style={[
                styles.dateLabel,
                deadlineWarning && styles.dangerText,
              ]}
            >
              解約期限:
            </Text>
            <Text
              style={[
                styles.dateValue,
                deadlineWarning && styles.dangerText,
              ]}
            >
              {formatDate(item.cancellationDeadline)}
              {item.cancellationDone && ' ✅ 解約済み'}
            </Text>
          </View>
        )}

        <View style={styles.rewardRow}>
          <DollarSign size={16} color={COLORS.primary} />
          <Text style={styles.rewardText}>
            {Number(item.reward).toLocaleString()}円
          </Text>
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={styles.completeButton}
            onPress={() => handleComplete(item)}
            activeOpacity={0.7}
          >
            <CheckCircle size={18} color={COLORS.card} />
            <Text style={styles.completeButtonText}>完了</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => handleCancel(item)}
            activeOpacity={0.7}
          >
            <XCircle size={18} color={COLORS.danger} />
            <Text style={styles.cancelButtonText}>キャンセル</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <ClipboardList size={64} color={COLORS.border} />
      <Text style={styles.emptyTitle}>案件がありません</Text>
      <Text style={styles.emptySubtitle}>
        新しい案件を追加してみましょう
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>進行中の案件</Text>
        <Text style={styles.headerCount}>{projects.length}件</Text>
      </View>

      <FlatList
        data={projects}
        keyExtractor={(item) => item.id}
        renderItem={renderProjectCard}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={
          projects.length === 0
            ? styles.emptyListContent
            : styles.listContent
        }
        showsVerticalScrollIndicator={false}
      />

      <ConfettiCannon
        ref={confettiRef}
        count={120}
        origin={{ x: -10, y: 0 }}
        autoStart={false}
        fadeOut
        fallSpeed={3000}
      />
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: COLORS.primary,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.card,
  },
  headerCount: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primaryLight,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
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
  cardDanger: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.danger,
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 12,
    gap: 6,
  },
  warningText: {
    color: COLORS.card,
    fontSize: 13,
    fontWeight: '600',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  dateSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 6,
  },
  dateLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  dateValue: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '500',
  },
  dangerText: {
    color: COLORS.danger,
    fontWeight: '700',
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 14,
    gap: 4,
  },
  rewardText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primary,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  completeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.success,
    borderRadius: 8,
    paddingVertical: 12,
    gap: 6,
  },
  completeButtonText: {
    color: COLORS.card,
    fontSize: 15,
    fontWeight: '700',
  },
  cancelButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 8,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.danger,
    gap: 6,
  },
  cancelButtonText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.border,
  },
});
