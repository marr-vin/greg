import { router } from 'expo-router';
import { useState } from 'react';
import { AuthForm } from '@/components/AuthForm';
import { Button, Field } from '@/components/ui';
import * as check from '@/lib/validate';
import { useAuth } from '@/state/AuthContext';
/** Optional. Links an email to the ID the person already has, so they can get back in on another phone. */
export default function AddEmail() {
  const auth = useAuth();
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false);
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
  const address = email.trim(), e = { email: check.email(email), password: check.password(password) };
  // The code works once. If only the password step failed, the email is already linked and needs no new code.
  const finish = async (answer: string | null) => { const r = await auth.finishLink(address, auth.user?.email?.toLowerCase() === address.toLowerCase() ? null : answer, password); setError(r.error); if (!r.error) router.dismissTo('/profile'); };
  const send = async () => {
    setTried(true); setNotice(null);
    if (e.email || e.password) return;
    setBusy(true);
    if (!auth.user && !(await auth.startGuest())) { setError("Can't reach the server. Check your connection and try again."); setBusy(false); return; }
    const r = await auth.linkEmail(address); setError(r.error);
    if (!r.error) { if (r.needsCode) setSent(true); else await finish(null); }
    setBusy(false);
  };
  const verify = async () => {
    setNotice(null);
    if (!/^\d{6,10}$/.test(code.trim())) return setError('Enter the code from the email. It has only numbers.');
    setBusy(true); await finish(code.trim()); setBusy(false);
  };
  const resend = async () => { const r = await auth.linkEmail(address); setError(r.error); setNotice(r.error ? null : 'We sent a new code.'); };
  if (sent) return <AuthForm title="Check your email" intro={`Enter the code we sent to ${address}. If you don't see it, look in your spam folder.`} error={error} notice={notice} action="Verify" busy={busy} onSubmit={() => void verify()} more={<><Button kind="plain" title="Send a new code" onPress={() => void resend()} /><Button kind="plain" title="Use a different email" onPress={() => { setSent(false); setCode(''); setError(null); }} /></>}>
    <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10} />
  </AuthForm>;
  return <AuthForm title="Add your email" intro="Use it to get your garage back if you lose or change your phone. Your GREG ID and everything in your garage stay the same." error={error} action="Send code" busy={busy} onSubmit={() => void send()} more={<Button kind="plain" title="I already have an account" onPress={() => router.replace('/login')} />}>
    <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={tried ? e.email : null} />
    <Field label="Choose a password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters" error={tried ? e.password : null} />
  </AuthForm>;
}
