import { router } from 'expo-router';
import { useState } from 'react';
import { AuthForm } from '@/components/AuthForm';
import { Button, Field } from '@/components/ui';
import * as check from '@/lib/validate';
import { useAuth } from '@/state/AuthContext';
import { useGarage } from '@/state/GarageStore';
export default function Signup() {
  const auth = useAuth(), { setPrefs } = useGarage();
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const e = { name: check.displayName(name), email: check.email(email), password: check.password(password) };
  const submit = async () => {
    setTried(true);
    if (e.name || e.email || e.password) return;
    setBusy(true); const r = await auth.signUp(name.trim(), email.trim(), password); setBusy(false); setError(r.error);
    if (r.error) return;
    setPrefs({ name: name.trim() });
    if (r.needsCode) router.push({ pathname: '/verify', params: { email: email.trim() } }); else { setPrefs({ onboarded: true }); router.dismissTo('/'); }
  };
  return <AuthForm title="Create an account" error={error} action="Create account" busy={busy} onSubmit={() => void submit()} more={<Button kind="plain" title="I already have an account" onPress={() => router.replace('/login')} />}>
    <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" maxLength={40} error={tried ? e.name : null} />
    <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={tried ? e.email : null} />
    <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters" error={tried ? e.password : null} />
  </AuthForm>;
}
