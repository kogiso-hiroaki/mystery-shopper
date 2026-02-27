import * as Notifications from 'expo-notifications';
import { parseISO, subDays, setHours, setMinutes } from 'date-fns';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export const requestPermissions = async () => {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
};

const applyTime = (date, timeStr) => {
  const [h, m] = timeStr.split(':').map(Number);
  return setMinutes(setHours(date, h), m);
};

const scheduleOne = async (title, body, triggerDate) => {
  const now = new Date();
  if (triggerDate <= now) return null;

  return await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: { date: triggerDate },
  });
};

export const scheduleProjectNotifications = async (project, settings) => {
  const ids = [];
  const { notifyTimePrevDay, notifyTimeSameDay } = settings;

  const dateFields = [
    { key: 'startDate', label: '開始日' },
    { key: 'midReportDate', label: '中間報告日' },
    { key: 'endDate', label: '終了日' },
  ];

  for (const { key, label } of dateFields) {
    if (!project[key]) continue;
    const date = parseISO(project[key]);

    const prevDay = applyTime(subDays(date, 1), notifyTimePrevDay);
    const id1 = await scheduleOne(
      `明日は${label}です`,
      `「${project.title}」の${label}が明日です`,
      prevDay
    );
    if (id1) ids.push(id1);

    const sameDay = applyTime(date, notifyTimeSameDay);
    const id2 = await scheduleOne(
      `本日は${label}です`,
      `「${project.title}」の${label}が本日です`,
      sameDay
    );
    if (id2) ids.push(id2);
  }

  if (project.cancellationDeadline) {
    const cancelDate = parseISO(project.cancellationDeadline);
    const cancelNotify = setMinutes(setHours(subDays(cancelDate, 1), 22), 0);
    const id3 = await scheduleOne(
      '解約期限が迫っています！',
      `「${project.title}」の${project.cancellationTarget || 'サービス'}の解約期限が明日です！`,
      cancelNotify
    );
    if (id3) ids.push(id3);
  }

  return ids;
};

export const cancelAllNotifications = async () => {
  await Notifications.cancelAllScheduledNotificationsAsync();
};

export const rescheduleAllNotifications = async (projects, settings) => {
  await cancelAllNotifications();
  for (const project of projects) {
    if (project.status === 'active') {
      await scheduleProjectNotifications(project, settings);
    }
  }
};
