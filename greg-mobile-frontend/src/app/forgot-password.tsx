import { router } from 'expo-router';
import { useState } from 'react';
import { AuthForm, PasswordField, ResendButton } from '@/components/AuthForm';
import { Button, Field } from '@/components/ui';
import * as check from '@/lib/validate';
import { useAuth } from '@/state/AuthContext';
import { useGarage } from '@/state/GarageStore';
export default function ForgotPassword() {
  const auth = useAuth(), { setPrefs } = useGarage();
  const [sent, setSent] = useState(false), [email, setEmail] = useState(''), [code, setCode] = useState(''), [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const run = async (job: () => Promise<{ error: string | null }>, done: () => void) => { setBusy(true); const r = await job(); setBusy(false); setError(r.error); if (!r.error) done(); };
  const send = () => { const bad = check.email(email); if (bad) return setError(bad); void run(() => auth.sendReset(email.trim()), () => setSent(true)); };
  const resend = async () => { const r = await auth.sendReset(email.trim()); setError(r.error); setNotice(r.error ? null : 'We sent a new code.'); };
  const finish = () => {
    const bad = check.code(code) ?? check.password(password, email);
    if (bad) return setError(bad);
    void run(() => auth.finishReset(email.trim(), code.trim(), password), () => { setPrefs({ onboarded: true }); router.dismissTo('/'); });
  };
  if (!sent) return <AuthForm title="Reset your password" intro="We'll email you a code." error={error} action="Send code" busy={busy} onSubmit={send}><Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={254} /></AuthForm>;
  return <AuthForm title="Choose a new password" intro={`If ${email.trim()} has an account, a code is on its way.`} error={error} action="Save new password" busy={busy} onSubmit={finish} notice={notice} more={<><ResendButton onSend={resend} /><Button kind="plain" title="Use a different email" onPress={() => { setSent(false); setError(null); setNotice(null); }} /></>}>
    <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} />
    <PasswordField label="New password" value={password} onChangeText={setPassword} autoComplete="new-password" hint="At least 8 characters" />
  </AuthForm>;
}
