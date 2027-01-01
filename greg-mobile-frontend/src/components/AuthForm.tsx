import type { ReactNode } from 'react';
import { BackHeader, Banner, Button, Screen, T } from './ui';
export function AuthForm({ title, intro, error, notice, action, busy, onSubmit, children, more }: { title: string; intro?: string; error: string | null; notice?: string | null; action: string; busy: boolean; onSubmit: () => void; children: ReactNode; more?: ReactNode }) {
  return <Screen header={<BackHeader title={title} />}>{intro ? <T tone="textMuted">{intro}</T> : null}{children}
    {error ? <Banner kind="error" text={error} /> : notice ? <Banner text={notice} /> : null}<Button title={action} busy={busy} onPress={onSubmit} />{more}</Screen>;
}
