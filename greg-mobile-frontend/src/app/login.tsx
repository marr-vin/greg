import { router } from 'expo-router';
import { useState } from 'react';
import { AuthForm } from '@/components/AuthForm';
import { Button, Field } from '@/components/ui';
import * as check from '@/lib/validate';
import { useAuth } from '@/state/AuthContext';
import { useGarage } from '@/state/GarageStore';
export default function Login() {
  const auth = useAuth(), { setPrefs } = useGarage();
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const e = { email: check.email(email), password: password ? null : 'Enter your password' };
  const submit = async () => {
    setTried(true);
    if (e.email || e.password) return;
    setBusy(true); const r = await auth.logIn(email.trim(), password); setBusy(false);
    if (r.needsCode) { router.push({ pathname: '/verify', params: { email: email.trim() } }); return; }
    setError(r.error);
    if (!r.error) { setPrefs({ onboarded: true }); router.dismissTo('/'); }
  };
  return <AuthForm title="Log in" error={error} action="Log in" busy={busy} onSubmit={() => void submit()} more={<><Button kind="plain" title="Forgot your password?" onPress={() => router.push('/forgot-password')} /><Button kind="plain" title="Create an account" onPress={() => router.replace('/signup')} /></>}>
    <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={tried ? e.email : null} />
    <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" error={tried ? e.password : null} />
  </AuthForm>;
}
