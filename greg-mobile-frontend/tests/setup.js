jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}), notificationAsync: jest.fn(async () => {}), NotificationFeedbackType: { Success: 'success' } }));
jest.mock('react-native-webview', () => { const { View } = require('react-native'); return { WebView: View }; });
jest.mock('expo-location', () => ({ Accuracy: { Balanced: 3 }, requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })), getCurrentPositionAsync: jest.fn(), getLastKnownPositionAsync: jest.fn(async () => null) }));
jest.mock('expo-notifications', () => ({
  setNotificationChannelAsync: jest.fn(async () => {}), requestPermissionsAsync: jest.fn(async () => ({ granted: true })), getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}), scheduleNotificationAsync: jest.fn(async () => 'id'), AndroidImportance: { DEFAULT: 5 }, SchedulableTriggerInputTypes: { DATE: 'date' },
}));
