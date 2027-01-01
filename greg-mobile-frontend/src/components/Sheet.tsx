import { useCallback, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackHeader, Button, IconButton, RevealField, T, type TypingBox } from './ui';

/** Keeps the box being typed in above the keyboard. Runs on focus, and again once the keyboard has taken its space. */
function useReveal() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null), content = useRef<ComponentRef<typeof View>>(null), typing = useRef<TypingBox>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const again = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (typing.current && content.current) typing.current.measureLayout(content.current, (_x, y) => scroll.current?.scrollTo({ y: Math.max(0, y - 44), animated: true }), () => {});
    }, 120);
  }, []);
  const reveal = useCallback((box: TypingBox) => { typing.current = box; if (box) again(); }, [again]);
  useEffect(() => { const sub = Keyboard.addListener('keyboardDidShow', again); return () => { sub.remove(); clearTimeout(timer.current); }; }, [again]);
  return { scroll, content, reveal, again };
}

export function Sheet({ open, title, onClose, children, footer, full }: { full?: boolean; open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const { colors, reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const { scroll, content, reveal, again } = useReveal();
  const body = <ScrollView ref={scroll} onLayout={again} style={full ? { flex: 1 } : { flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ width: '100%', maxWidth: 600, alignSelf: 'center' }}>
    <View ref={content} collapsable={false} style={{ paddingHorizontal: space.screen, paddingTop: space.sm, paddingBottom: space.xl, gap: 20 }}><RevealField.Provider value={reveal}>{children}</RevealField.Provider></View></ScrollView>;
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
