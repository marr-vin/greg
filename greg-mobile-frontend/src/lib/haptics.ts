import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
const quiet = (run: () => Promise<void>) => { if (Platform.OS !== 'web') run().catch(() => {}); };
export const tapFeedback = () => quiet(() => Haptics.selectionAsync());
export const doneFeedback = () => quiet(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
