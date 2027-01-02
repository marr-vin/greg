jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}), notificationAsync: jest.fn(async () => {}), NotificationFeedbackType: { Success: 'success' } }));
jest.mock('react-native-webview', () => { const { View } = require('react-native'); return { WebView: View }; });
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(async () => {}) }));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => {}), deactivateKeepAwake: jest.fn(async () => {}) }));
jest.mock('expo-location', () => ({ Accuracy: { Balanced: 3, BestForNavigation: 6 }, getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })), hasServicesEnabledAsync: jest.fn(async () => true), enableNetworkProviderAsync: jest.fn(async () => {}), watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })), requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })), getCurrentPositionAsync: jest.fn(), getLastKnownPositionAsync: jest.fn(async () => null) }));
jest.mock('expo-notifications', () => ({
  setNotificationChannelAsync: jest.fn(async () => {}), requestPermissionsAsync: jest.fn(async () => ({ granted: true })), getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}), scheduleNotificationAsync: jest.fn(async () => 'id'), getLastNotificationResponse: jest.fn(() => null), clearLastNotificationResponse: jest.fn(), addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })), AndroidImportance: { DEFAULT: 5 }, SchedulableTriggerInputTypes: { DATE: 'date' },
}));
