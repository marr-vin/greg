import { router } from 'expo-router';
import { useState } from 'react';
import { AuthForm, PasswordField } from '@/components/AuthForm';
import { Banner, Button, Field } from '@/components/ui';
import * as check from '@/lib/validate';
import { useAuth } from '@/state/AuthContext';
import { useGarage } from '@/state/GarageStore';
import { push } from '@/lib/nav';
export default function Login() {
  const auth = useAuth(), { setPrefs, data } = useGarage();
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const e = { email: check.email(email), password: password ? null : 'Enter your password' };
  const submit = async () => {
    setTried(true);
    if (e.email || e.password) return;
    setBusy(true); const r = await auth.logIn(email.trim(), password); setBusy(false);
    setError(r.error);
    if (!r.error) { setPrefs({ onboarded: true }); router.dismissTo('/'); }
  };
  return <AuthForm title="Log in" error={error} action="Log in" busy={busy} onSubmit={() => void submit()} more={<><Button kind="plain" title="Forgot your password?" onPress={() => push('/forgot-password')} /><Button kind="plain" title="Start without an email" onPress={() => { setPrefs({ onboarded: true }); router.dismissTo('/'); }} /></>}>
    {auth.user?.guest && data.vehicles.length ? <Banner text="Logging in adds the vehicles on this phone to that account. Only use your own account here." /> : null}
    <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={254} error={tried ? e.email : null} />
    <PasswordField label="Password" value={password} onChangeText={setPassword} autoComplete="current-password" error={tried ? e.password : null} />
  </AuthForm>;
}
