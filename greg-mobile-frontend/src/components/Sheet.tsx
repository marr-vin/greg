import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackHeader, Button, IconButton, T } from './ui';

export function Sheet({ open, title, onClose, children, footer, full }: { full?: boolean; open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const { colors, reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const body = <ScrollView style={full ? { flex: 1 } : { flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: space.screen, paddingTop: space.sm, paddingBottom: space.xl, gap: 20 }}>{children}</ScrollView>;
  const foot = footer ? <View style={{ width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: space.screen, paddingVertical: space.md, gap: space.sm }}>{footer}</View> : null;
  // A full page inside the modal, so moving between a part and its forms never opens one modal over another.
  if (full) return <Modal visible={open} animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View style={{ width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: space.screen }}><BackHeader title={title} onBack={onClose} /></View>
      {body}{foot ? <View style={{ borderTopWidth: 1, borderColor: colors.border }}>{foot}</View> : null}
    </View>
  </Modal>;
  return <Modal visible={open} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
      <View accessibilityViewIsModal style={{ maxHeight: '90%', width: '100%', maxWidth: 600, alignSelf: 'center', backgroundColor: colors.canvas, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingBottom: insets.bottom }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space.screen, paddingRight: space.sm, paddingTop: space.md }}>
          <T v="headline" style={{ flex: 1 }}>{title}</T><IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        {body}{foot ? <View style={{ borderTopWidth: 1, borderColor: colors.border }}>{foot}</View> : null}
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
export const Confirm = ({ open, title, body, action, onConfirm, onClose }: { open: boolean; title: string; body: string; action: string; onConfirm: () => void; onClose: () => void }) =>
  <Sheet open={open} title={title} onClose={onClose} footer={<><Button kind="danger" title={action} onPress={onConfirm} /><Button kind="secondary" title="Cancel" onPress={onClose} /></>}><T>{body}</T></Sheet>;
