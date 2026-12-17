import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, Sparkles } from 'lucide-react';
import { activeMembers, confirmHeal, previewHeal, useStore } from '../lib/store';
import { firstName } from '../lib/format';
import { shuffle } from '../lib/rng';
import type { HealMode } from '../lib/types';
import { Page } from '../components/Page';
import { Button, Card } from '../components/ui';
import { PrivacyMeter } from '../components/bits';
import { useToast } from '../components/Toast';
import { NotInCircle, useCircle } from './useCircle';

const MODES: { id: HealMode; title: string; line: string; rate: string; unit: string }[] = [
  { id: 'ripple', title: 'Ripple', line: 'About three people change, with decoys. Recommended.', rate: '~3', unit: 'change' },
  { id: 'splice', title: 'Quick patch', line: 'One person changes, but they can work out who the dropout had.', rate: '1', unit: 'changes' },
  { id: 'full', title: 'Full redraw', line: 'Everyone gets a new person. Nothing leaks.', rate: 'All', unit: 'change' },
];

export default function Heal() {
  const { circle, isOrganizer } = useCircle();
  const navigate = useNavigate();
  const toast = useToast();
  const pending = useStore((s) => (circle ? s.pending[circle.id] : undefined));
  const [mode, setMode] = useState<HealMode>(circle?.healMode ?? 'ripple');
  const [busy, setBusy] = useState(false);

  // Organizer sees counts only, never who changed: dots are shuffled.
  const plan = useMemo(() => (circle && pending ? previewHeal(circle.id, mode) : null), [circle, pending, mode]);
  const dots = useMemo(
    () => (plan ? shuffle(Array.from({ length: plan.remaining }, (_, i) => ({ id: `d${i}`, changed: i < plan.notified }))) : []),
    [plan],
  );

  if (!circle) return <NotInCircle />;
  if (!isOrganizer || !pending || !plan) return <Navigate to={`/c/${circle.id}`} replace />;

  const dropper = circle.members.find((m) => m.id === pending.userId);
  const left = activeMembers(circle).length - 1;

  return (
    <Page
      back={`/c/${circle.id}`}
      title={circle.name}
      action={
        <Button
          variant="primary"
          block
          loading={busy}
          disabled={!plan.possible}
          icon={<Sparkles size={18} aria-hidden />}
          onClick={async () => {
            setBusy(true);
            await confirmHeal(circle.id, plan);
            toast(`Repaired. ${plan.notified} ${plan.notified === 1 ? 'person was' : 'people were'} told privately.`);
            navigate(`/c/${circle.id}`, { replace: true });
          }}
        >
          Repair and reseal
        </Button>
      }
    >
      <h1 className="screen-title">{dropper ? `${firstName(dropper.name)} can’t make it` : 'Someone can’t make it'}</h1>
      <p className="muted-night screen-lede">
        Pick how to fill the gap. You’ll only ever see how many people change, never who.
      </p>

      <fieldset className="modes">
        <legend className="visually-hidden">Repair method</legend>
        {MODES.map((m) => (
          <label key={m.id} className={`mode${mode === m.id ? ' is-on' : ''}`}>
            <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} />
            <span className="mode__stub" aria-hidden>
              <span className="mode__rate num">{m.rate}</span>
              <span className="mode__unit">{m.unit}</span>
            </span>
            <span className="mode__text">
              <span className="mode__title">{m.title}</span>
              <span className="mode__line">{m.line}</span>
            </span>
            <span className="mode__tick" aria-hidden>{mode === m.id && <Check size={16} />}</span>
          </label>
        ))}
      </fieldset>

      <Card className="meter-card">
        <h2 className="card__title">Privacy meter</h2>
        <PrivacyMeter plan={plan} names={dots} />
        {plan.mode !== mode && plan.possible && (
          <p className="field__hint">
            {mode === 'ripple' ? 'Not enough free people for decoys here, so this falls back to a ' : 'This falls back to a '}
            {plan.mode === 'splice' ? 'quick patch' : 'full redraw'}.
          </p>
        )}
        <p className="field__hint num">{left} people left in the circle. People who marked their gift as bought are never moved.</p>
      </Card>
    </Page>
  );
}
