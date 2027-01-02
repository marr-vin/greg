import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { createContext, useCallback, useContext, useEffect, useState, useRef, type ComponentProps, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, Animated, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type AccessibilityState, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { tapFeedback } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space, touch, type, type Colors, type TypeStyle } from '@/theme/tokens';

import { Pop, usePress } from './motion';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export const Icon = ({ name, size = 24, color }: { name: IconName; size?: number; color?: string }) => {
  const { colors } = useTheme();
  return <MaterialCommunityIcons name={name} size={size} color={color ?? colors.textMuted} accessibilityElementsHidden importantForAccessibility="no" />;
};

type TProps = TextProps & { v?: TypeStyle; tone?: keyof Colors; right?: boolean; center?: boolean; tabular?: boolean };
export function T({ v = 'body', tone, right, center, tabular, style, ...rest }: TProps) {
  const { colors } = useTheme();
  const muted = v === 'secondary' || v === 'caption', header = v === 'display' || v === 'title' || v === 'headline' || v === 'bar' || v === 'section';
  return <Text {...rest} accessibilityRole={rest.accessibilityRole ?? (header ? 'header' : undefined)}
    style={[type[v], { color: colors[tone ?? (muted ? 'textMuted' : 'text')] }, right && { textAlign: 'right' }, center && { textAlign: 'center' }, tabular && { fontVariant: ['tabular-nums'] }, style]} />;
}

type Box = ComponentRef<typeof View>;
type Spot = RefObject<Box | null>;
const Problems = createContext<(spot: Spot) => () => void>(() => () => {});
/** For anything that can show an error. Lets its Screen scroll to it. */
export function useProblem(error: string | null | undefined): Spot {
  const add = useContext(Problems), spot = useRef<Box>(null), wrong = !!error;
  useEffect(() => (wrong ? add(spot) : undefined), [add, wrong]);
  return spot;
}
export const ErrorText = ({ text }: { text: string }) => {
  const { colors } = useTheme();
  return <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="alert-circle-outline" size={18} color={colors.dangerText} /><T v="secondary" tone="dangerText" style={{ flex: 1 }}>{text}</T></View>;
};
/**
 * One left edge for every screen: 20 points, with a readable maximum width on tablets.
 * Each time `refused` goes up, it scrolls to the first field with an error, so nobody is stopped by one they can't see.
 */
export function Screen({ children, header, footer, tabs, refused = 0 }: { children: ReactNode; header?: ReactNode; footer?: ReactNode; tabs?: boolean; refused?: number }) {
  const { colors, reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null), content = useRef<Box>(null), spots = useRef(new Set<Spot>()), seen = useRef(refused);
  const add = useCallback((spot: Spot) => { const all = spots.current; all.add(spot); return () => { all.delete(spot); }; }, []);
  useEffect(() => {
    if (refused === seen.current) return;
    seen.current = refused; Keyboard.dismiss();
    // After the errors are drawn, since they push things down.
    const timer = setTimeout(() => {
      let top = Infinity;
      for (const spot of spots.current) if (content.current) spot.current?.measureLayout?.(content.current, (_x, y) => { if (y < top) { top = y; scroll.current?.scrollTo({ y: Math.max(0, y - 16), animated: !reduceMotion }); } }, () => {});
    }, 80);
    return () => clearTimeout(timer);
  }, [refused, reduceMotion]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top }}>
      {header ? <View style={[styles.column, { paddingHorizontal: space.screen }]}>{header}</View> : null}
      <ScrollView ref={scroll} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View ref={content} collapsable={false} style={[styles.column, { paddingHorizontal: space.screen, paddingTop: space.sm, paddingBottom: space.xxl + (footer || tabs ? 0 : insets.bottom), gap: space.xl }]}>
          <Problems.Provider value={add}>{children}</Problems.Provider>
        </View>
      </ScrollView>
      {footer ? <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.canvas }}>
        <View style={[styles.column, { paddingHorizontal: space.screen, paddingTop: space.md, paddingBottom: space.md + insets.bottom, gap: space.sm }]}>{footer}</View>
      </View> : null}
    </View>
  );
}
export const TabHeader = ({ title, intro, right }: { title: string; intro?: string; right?: ReactNode }) =>
  <View style={[styles.header, { paddingTop: space.md, paddingBottom: space.sm }]}><View style={{ flex: 1 }}><T v="title">{title}</T>{intro ? <T tone="textMuted">{intro}</T> : null}</View>{right}</View>;
export function BackHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  const { colors } = useTheme();
  return <View style={[styles.header, { gap: space.md, paddingVertical: space.sm }]}>
    <IconButton icon="arrow-left" label="Go back" onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} style={{ borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }} />
    <T v="bar" style={{ flex: 1 }}>{title}</T>
  </View>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
/** A part or guide icon on a soft circle, so lists can be scanned by picture. */
export const IconTile = ({ name, color, tint, size = 44 }: { name: IconName; color?: string; tint?: string; size?: number }) => {
  const { colors } = useTheme();
  return <View style={{ width: size, height: size, borderRadius: radius.full, backgroundColor: tint ?? colors.sunken, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={Math.round(size * 0.52)} color={color ?? colors.text} /></View>;
};
export function Button({ title, onPress, kind = 'primary', icon, disabled, busy, label, style }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'plain'; icon?: IconName; disabled?: boolean; busy?: boolean; label?: string; style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const look = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    secondary: { bg: colors.sunken, fg: colors.text, border: colors.sunken },
    danger: { bg: colors.dangerFill, fg: colors.onDangerFill, border: colors.dangerFill },
    plain: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
  }[kind];
  const off = disabled || busy;
  const { scale, ...press } = usePress();
  return <AnimatedPressable {...press} accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress}
    style={[styles.button, { backgroundColor: look.bg, borderColor: look.border, opacity: disabled ? 0.45 : 1, transform: [{ scale }] }, style]}>
    {busy ? <ActivityIndicator color={look.fg} /> : icon ? <Icon name={icon} size={20} color={look.fg} /> : null}
    <T v="button" center style={{ color: look.fg, flexShrink: 1 }}>{title}</T>
  </AnimatedPressable>;
}
export function IconButton({ icon, label, onPress, color, style }: { icon: IconName; label: string; onPress: () => void; color?: string; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.5 : 1 }, style]}>
    <Icon name={icon} color={color ?? colors.text} />
  </Pressable>;
}
/** A white card. `flush` is for lists of rows; give it a title and the heading sits inside the card. */
export function Card({ children, style, flush, title, action }: { children: ReactNode; style?: StyleProp<ViewStyle>; flush?: boolean; title?: string; action?: ReactNode }) {
  const { colors } = useTheme();
  const head = title ? <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, flush && { minHeight: 56, marginHorizontal: space.lg, paddingTop: space.sm, borderBottomWidth: 1, borderColor: colors.border }]}><T v="section" style={{ flex: 1, paddingVertical: flush ? space.sm : 0 }}>{title}</T>{action}</View> : null;
  return <View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card, overflow: 'hidden' }, !flush && { padding: space.lg, gap: space.md }, style]}>{head}{children}</View>;
}
/** A heading with loose content under it, such as chips. Lists use a Card with a title. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <View style={{ gap: space.md }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}><T v="section" style={{ flex: 1 }}>{title}</T>{action}</View>
    {children}
  </View>;
}
/** Rows inside a flush Card. Lines are drawn between rows, never after the last one. */
export function Row({ title, detail, left, right, onPress, first, role = 'button', state, label, strike }: {
  title: string; detail?: string; left?: ReactNode; right?: ReactNode; onPress?: () => void; first?: boolean; role?: 'button' | 'checkbox' | 'radio'; state?: AccessibilityState; label?: string; strike?: boolean;
}) {
  const { colors } = useTheme();
  const body = <>
    {left}
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 96 }}>
      <T v="strong" style={strike && { textDecorationLine: 'line-through', color: colors.textMuted }}>{title}</T>
      {detail ? <T v="secondary" tabular>{detail}</T> : null}
    </View>
    {right}
  </>;
  // The line stops short of the card's edges, so it is drawn on its own.
  const line = first ? null : <View style={{ height: 1, marginHorizontal: space.lg, backgroundColor: colors.border }} />;
  if (!onPress) return <View>{line}<View style={styles.row}>{body}</View></View>;
  return <View>{line}<Pressable accessibilityRole={role} accessibilityState={state} aria-checked={role === 'button' ? undefined : !!state?.checked} accessibilityLabel={label ?? [title, detail].filter(Boolean).join(', ')} onPress={onPress}
    style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.sunken }]}>{body}</Pressable></View>;
}
export const CheckRow = ({ title, detail, checked, onPress, first, right }: { title: string; detail?: string; checked: boolean; onPress: () => void; first?: boolean; right?: ReactNode }) => {
  const { colors } = useTheme();
  const row = <Row first={first || !!right} role="checkbox" state={{ checked }} title={title} detail={detail} strike={checked} onPress={() => { tapFeedback(); onPress(); }}
    left={<Pop when={checked}><Icon name={checked ? 'check-circle' : 'checkbox-blank-circle-outline'} size={28} color={checked ? colors.accent : colors.control} /></Pop>} />;
  // A delete button sits beside the checkbox, not inside it, so screen readers reach both.
  return right ? <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: first ? 0 : 1, borderColor: colors.border }}><View style={{ flex: 1 }}>{row}</View>{right}</View> : row;
};
export function Chip({ label, selected, onPress, icon, fill }: { fill?: boolean; label: string; selected?: boolean; onPress: () => void; icon?: IconName }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} aria-pressed={!!selected} accessibilityLabel={label} onPress={onPress} hitSlop={{ top: 4, bottom: 4 }}
    style={({ pressed }) => [styles.chip, fill && { flexGrow: 1, flexBasis: '20%', justifyContent: 'center', paddingHorizontal: 2 }, { backgroundColor: selected ? colors.primary : colors.sunken, opacity: pressed ? 0.7 : 1 }]}>
    {icon ? <Icon name={icon} size={18} color={selected ? colors.onPrimary : colors.text} /> : null}
    <T v="label" style={{ color: selected ? colors.onPrimary : colors.text }}>{label}</T>
  </Pressable>;
}
export const Chips = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>;
/** Two to four short options in one track. It wraps when the text is large. */
export function Segments<V extends string | number>({ options, value, onChange, wrong }: { options: { value: V; label: string }[]; value: V | null; onChange: (v: V) => void; wrong?: boolean }) {
  const { colors, scheme } = useTheme();
  const bg = scheme === 'dark' ? colors.primary : colors.surface, fg = scheme === 'dark' ? colors.onPrimary : colors.primary;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: space.xs, borderRadius: 26, backgroundColor: colors.sunken, ...(wrong ? { borderWidth: 2, borderColor: colors.dangerText } : null) }}>
    {options.map((o) => { const on = o.value === value;
      return <Pressable key={String(o.value)} accessibilityRole="button" accessibilityState={{ selected: on }} aria-pressed={on} accessibilityLabel={o.label} onPress={() => onChange(o.value)}
        style={({ pressed }) => ({ flexGrow: 1, minHeight: 44, paddingHorizontal: space.sm, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? bg : 'transparent', opacity: pressed ? 0.7 : 1 })}>
        <T v="label" center style={{ color: on ? fg : colors.text }}>{o.label}</T></Pressable>; })}</View>;
}
export function Choice<V extends string | number>({ label, options, value, onChange, error }: { label: string; options: { value: V; label: string }[]; value: V | null; onChange: (v: V) => void; error?: string | null }) {
  const spot = useProblem(error);
  return <View ref={spot} collapsable={false} style={{ gap: space.sm }} accessibilityLabel={label}><T v="label">{label}</T>
    {options.length <= 4 ? <Segments options={options} value={value} onChange={onChange} wrong={!!error} />
      : <Chips>{options.map((o) => <Chip key={String(o.value)} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />)}</Chips>}
    {error ? <ErrorText text={error} /> : null}</View>;
}
export type TypingBox = ComponentRef<typeof TextInput> | null;
/** Set by a Sheet. A box reports itself here while it is being typed in, so it can be scrolled into view. */
export const RevealField = createContext<(box: TypingBox) => void>(() => {});
export function Field({ label, unit, error, hint, left, right, hideLabel, ...input }: TextInputProps & { label: string; hideLabel?: boolean; left?: ReactNode; unit?: string; error?: string | null; hint?: string; right?: ReactNode }) {
  const { colors, scheme } = useTheme();
  const [focused, setFocused] = useState(false);
  const reveal = useContext(RevealField), box = useRef<ComponentRef<typeof TextInput>>(null), spot = useProblem(error);
  return <View ref={spot} collapsable={false} style={{ gap: 6 }}>
    {hideLabel ? null : <T v="label">{label}</T>}
    <View style={[styles.field, { backgroundColor: colors.surface, borderColor: error ? colors.dangerText : focused ? colors.primary : colors.control, borderWidth: error || focused ? 2 : 1, paddingHorizontal: error || focused ? space.lg - 1 : space.lg }]}>
      {left}
      <TextInput ref={box} accessibilityLabel={unit ? `${label}, ${unit}` : label} accessibilityHint={error ?? hint} placeholderTextColor={colors.textMuted} selectionColor={colors.primary} keyboardAppearance={scheme}
        {...input} onFocus={(e) => { setFocused(true); reveal(box.current); input.onFocus?.(e); }} onBlur={(e) => { setFocused(false); reveal(null); input.onBlur?.(e); }} style={[type.body, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null, { lineHeight: undefined, flex: 1, minWidth: 0, minHeight: touch, color: colors.text, paddingVertical: space.sm }, unit ? { fontVariant: ['tabular-nums'] } : null, input.style]} />
      {unit ? <T tone="textMuted">{unit}</T> : null}{right}
    </View>
    {error ? <ErrorText text={error} />
      : hint ? <T v="secondary">{hint}</T> : null}
  </View>;
}
export function Banner({ text, kind = 'info', action, onAction }: { text: string; kind?: 'info' | 'warn' | 'error'; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  const color = kind === 'error' ? colors.dangerText : colors.text;
  return <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start', backgroundColor: { info: colors.sunken, warn: colors.warnTint, error: colors.badTint }[kind], borderRadius: radius.field, padding: space.md + 2 }}>
    <Icon name={kind === 'info' ? 'information-outline' : 'alert-outline'} size={20} color={color} />
    <View style={{ flex: 1 }}><T v="secondary" tone="text">{text}</T>
      {action && onAction ? <Pressable accessibilityRole="button" onPress={onAction} style={{ minHeight: touch, justifyContent: 'center', alignSelf: 'flex-start' }}><T v="button" style={{ textDecorationLine: 'underline' }}>{action}</T></Pressable> : null}
    </View>
  </View>;
}
export function Empty({ icon, art, title, body, action, onAction, compact }: { compact?: boolean; icon: IconName; art?: ReactNode; title: string; body: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return <View style={{ alignItems: 'center', paddingVertical: compact ? space.lg : space.xxl, gap: compact ? space.sm : space.md }}>
    {compact ? <Icon name={icon} size={32} color={colors.textMuted} /> : art ? <View style={{ alignSelf: 'stretch', borderRadius: radius.card, overflow: 'hidden' }}>{art}</View> : <View style={{ width: 72, height: 72, borderRadius: radius.full, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={32} color={colors.text} /></View>}
    <T v={compact ? 'section' : 'headline'} center>{title}</T><T center tone="textMuted" style={{ maxWidth: 320 }}>{body}</T>
    {action && onAction ? <Button title={action} onPress={onAction} style={{ alignSelf: 'stretch', marginTop: space.sm }} /> : null}
  </View>;
}
export function Loading({ label = 'Loading' }: { label?: string }) {
  const { colors, reduceMotion } = useTheme();
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }), Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);
  return <Animated.View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={{ gap: space.lg, opacity: pulse }}>
    {[148, 56, 56, 56].map((h, i) => <View key={i} style={{ height: h, borderRadius: radius.card, backgroundColor: colors.sunken }} />)}
  </Animated.View>;
}
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.control }} thumbColor="#FFFFFF" ios_backgroundColor={colors.control} />;
}
const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  button: { minHeight: 56, borderRadius: radius.button, borderWidth: 1, paddingHorizontal: space.lg, paddingVertical: space.sm, flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
  // Wrapping lets a badge or number drop under its label at large text sizes.
  row: { flexWrap: 'wrap', alignContent: 'center', minHeight: 64, paddingHorizontal: space.lg, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 14 },
  chip: { minHeight: 44, borderRadius: radius.full, paddingHorizontal: 16, paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  field: { minHeight: 56, borderRadius: radius.field, flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
