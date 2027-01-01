import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AuthForm } from '@/components/AuthForm';
import { Button, Field } from '@/components/ui';
import { useAuth } from '@/state/AuthContext';
import { useGarage } from '@/state/GarageStore';
export default function Verify() {
  const { email = '' } = useLocalSearchParams<{ email: string }>();
  const auth = useAuth(), { setPrefs } = useGarage();
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
  const submit = async () => {
    setNotice(null);
    if (!/^\d{6,10}$/.test(code.trim())) return setError('Enter the code from the email. It has only numbers.');
    setBusy(true); const r = await auth.verify(email, code.trim()); setBusy(false); setError(r.error);
    if (!r.error) { setPrefs({ onboarded: true }); router.dismissTo('/'); }
  };
  const resend = async () => { const r = await auth.resend(email); setError(r.error); setNotice(r.error ? null : 'We sent a new code.'); };
  return <AuthForm title="Check your email" intro={`Enter the code we sent to ${email || 'your email'}.`} error={error} notice={notice} action="Verify" busy={busy} onSubmit={() => void submit()} more={<Button kind="plain" title="Send a new code" onPress={() => void resend()} />}>
    <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10} />
  </AuthForm>;
}
