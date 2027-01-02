import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { BackHeader, Banner, Button, Field, IconButton, Screen, T } from './ui';
export function AuthForm({ title, intro, error, notice, action, busy, onSubmit, children, more }: { title: string; intro?: string; error: string | null; notice?: string | null; action: string; busy: boolean; onSubmit: () => void; children: ReactNode; more?: ReactNode }) {
  return <Screen header={<BackHeader title={title} />}>{intro ? <T tone="textMuted">{intro}</T> : null}{children}
    {error ? <Banner kind="error" text={error} /> : notice ? <Banner text={notice} /> : null}<Button title={action} busy={busy} onPress={onSubmit} />{more}</Screen>;
}
/** Hidden as it is typed, with a button to check it. */
export function PasswordField(props: ComponentProps<typeof Field>) {
  const [shown, setShown] = useState(false);
  return <Field {...props} secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false} right={<IconButton icon={shown ? 'eye-off-outline' : 'eye-outline'} label={shown ? 'Hide password' : 'Show password'} onPress={() => setShown(!shown)} style={{ marginRight: -12 }} />} />;
}
/** Waits a minute between codes, which is what the server allows. */
export function ResendButton({ onSend }: { onSend: () => Promise<void> }) {
  const [left, setLeft] = useState(60), [busy, setBusy] = useState(false);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  return <Button kind="plain" title={left > 0 ? `Send a new code in ${left} s` : 'Send a new code'} disabled={left > 0} busy={busy} onPress={() => { setBusy(true); void onSend().finally(() => { setBusy(false); setLeft(60); }); }} />;
}
