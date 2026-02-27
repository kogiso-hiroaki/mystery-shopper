import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Dimensions, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { BarChart } from 'react-native-chart-kit';
import {
  format,
  parseISO,
  subMonths,
  startOfMonth,
  endOfMonth,
  isWithinInterval,
} from 'date-fns';
import { loadProjects } from '../utils/storage';
import { COLORS } from '../constants';
import { TrendingUp, Award, Calculator } from 'lucide-react-native';

const screenWidth = Dimensions.get('window').width - 32;

const chartConfig = {
  backgroundColor: COLORS.card,
  backgroundGradientFrom: COLORS.card,
  backgroundGradientTo: COLORS.card,
  color: (opacity = 1) => `rgba(79, 70, 229, ${opacity})`,
  decimalCount: 0,
  barPercentage: 0.6,
  labelColor: () => COLORS.textSecondary,
  propsForBackgroundLines: {
    strokeDasharray: '',
    stroke: COLORS.border,
    strokeWidth: 1,
  },
};

export default function AnalyticsScreen() {
  const [monthlyData, setMonthlyData] = useState([]);
  const [completedProjects, setCompletedProjects] = useState([]);

  useFocusEffect(
    useCallback(() => {
      const fetchData = async () => {
        const projects = await loadProjects();
        const completed = projects.filter((p) => p.status === 'completed');
        setCompletedProjects(completed);

        const now = new Date();
        const months = [];

        for (let i = 5; i >= 0; i--) {
          const target = subMonths(now, i);
          const monthStart = startOfMonth(target);
          const monthEnd = endOfMonth(target);
          const label = `${format(target, 'M')}月`;

          const total = completed.reduce((sum, project) => {
            if (!project.completedDate) return sum;
            const completedDate = parseISO(project.completedDate);
            if (isWithinInterval(completedDate, { start: monthStart, end: monthEnd })) {
              return sum + (project.reward || 0);
            }
            return sum;
          }, 0);

          months.push({ label, total });
        }

        setMonthlyData(months);
      };

      fetchData();
    }, [])
  );

  const totalReward = completedProjects.reduce(
    (sum, p) => sum + (p.reward || 0),
    0
  );
  const averageReward =
    completedProjects.length > 0
      ? Math.round(totalReward / completedProjects.length)
      : 0;

  const hasData = completedProjects.length > 0;

  const barChartData = {
    labels: monthlyData.map((m) => m.label),
    datasets: [
      {
        data: monthlyData.length > 0 ? monthlyData.map((m) => m.total) : [0],
      },
    ],
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>分析レポート</Text>

      {!hasData ? (
        <View style={styles.emptyContainer}>
          <TrendingUp size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyTitle}>データがありません</Text>
          <Text style={styles.emptyMessage}>
            完了した案件があると{'\n'}ここにグラフが表示されます
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>月別報酬（過去6ヶ月）</Text>
            <BarChart
              data={barChartData}
              width={screenWidth}
              height={220}
              yAxisSuffix="円"
              chartConfig={chartConfig}
              fromZero
              showValuesOnTopOfBars
              style={styles.chart}
            />
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Award size={24} color={COLORS.success} />
              <Text style={styles.statValue}>{completedProjects.length}</Text>
              <Text style={styles.statLabel}>完了案件数</Text>
            </View>

            <View style={styles.statCard}>
              <TrendingUp size={24} color={COLORS.primary} />
              <Text style={styles.statValue}>
                ¥{totalReward.toLocaleString()}
              </Text>
              <Text style={styles.statLabel}>合計報酬</Text>
            </View>

            <View style={styles.statCard}>
              <Calculator size={24} color={COLORS.warning} />
              <Text style={styles.statValue}>
                ¥{averageReward.toLocaleString()}
              </Text>
              <Text style={styles.statLabel}>平均報酬</Text>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 16,
  },
  chartCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  chart: {
    borderRadius: 8,
    marginLeft: -16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 16,
  },
  emptyMessage: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});
