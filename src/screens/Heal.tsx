import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, Sparkles } from 'lucide-react';
import { activeMembers, confirmHeal, getState, previewHeal, setNoSwaps, useStore } from '../lib/store';
import { firstName } from '../lib/format';
import { shuffle } from '../lib/rng';
import type { HealMode } from '../lib/types';
import type { HealPlan } from '../lib/draw';
import { useAttempt } from '../lib/useAttempt';
import { Page } from '../components/Page';
import { Button, ButtonLink, Card } from '../components/ui';
import { PrivacyMeter } from '../components/bits';
import { useToast } from '../components/Toast';
import { NotInCircle, useCircle } from './useCircle';

const MODES: { id: HealMode; title: string; line: string; rate: string; unit: string }[] = [
  { id: 'ripple', title: 'Ripple', line: 'About three people change, with decoys. Recommended.', rate: '~3', unit: 'change' },
  { id: 'splice', title: 'Quick patch', line: 'One person changes, but they can work out who the dropout had.', rate: '1', unit: 'changes' },
  { id: 'full', title: 'Full redraw', line: 'Everyone gets a new person. Nothing leaks.', rate: 'All', unit: 'change' },
];

export default function Heal() {
  const { circle, isOrganizer, loading } = useCircle();
  const navigate = useNavigate();
  const toast = useToast();
  const pending = useStore((s) => (circle ? s.pending[circle.id] : undefined));
  const waiting = useStore((s) => (circle ? (s.queue[circle.id] ?? []).length : 0));
  const [mode, setMode] = useState<HealMode>(circle?.healMode ?? 'ripple');
  const confirm = useAttempt();
  const check = useAttempt();
  const [plan, setPlan] = useState<HealPlan | null>(null);
  const [asked, setAsked] = useState(false);

  // Re-check the options when something that changes them changes, not on every
  // background refresh (which hands us a new circle object each time).
  const circleId = circle?.id;
  const dropperId = pending?.userId;
  const signature = circle ? `${circle.noSwaps}|${circle.rules.length}|${circle.members.length}` : '';
  useEffect(() => {
    if (!circleId || !dropperId) return;
    let alive = true;
    void check.run(() => previewHeal(circleId, mode), { quiet: false }).then((p) => {
      if (!alive) return;
      setPlan(p ?? null);
      setAsked(true);
    });
    return () => {
      alive = false;
    };
    // The signature stands in for the circle's settings.
  }, [circleId, dropperId, mode, signature]);

  const dots = useMemo(
    () => (plan ? shuffle(Array.from({ length: plan.remaining }, (_, i) => ({ id: `d${i}`, changed: i < plan.notified }))) : []),
    [plan],
  );

  if (!circle) return <NotInCircle loading={loading} />;
  if (!isOrganizer || !pending) return <Navigate to={`/c/${circle.id}`} replace />;
  if (!plan) {
    // First answer still on its way, or the server refused (the toast says why).
    return asked ? (
      <Navigate to={`/c/${circle.id}`} replace />
    ) : (
      <Page back={`/c/${circle.id}`} title={circle.name}>
        <p className="muted-night" role="status">Checking your options…</p>
      </Page>
    );
  }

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
          loading={confirm.busy}
          disabled={!plan.possible}
          icon={<Sparkles size={18} aria-hidden />}
          onClick={async () => {
            const done = await confirm.run(async () => {
              await confirmHeal(circle.id, plan);
              return true;
            });
            if (!done) return;
            const next = getState().pending[circle.id];
            toast(`Repaired. ${plan.notified} ${plan.notified === 1 ? 'person was' : 'people were'} told privately.`);
            setMode('ripple');
            setPlan(null);
            setAsked(false);
            // Someone else dropped out too: go straight to their repair.
            navigate(next ? `/c/${circle.id}/heal` : `/c/${circle.id}`, { replace: true });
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
      {waiting > 0 && (
        <p className="heal__queue num">
          {waiting} more {waiting === 1 ? 'person has' : 'people have'} dropped out. You’ll repair {waiting === 1 ? 'that' : 'those'} next, one at a time.
        </p>
      )}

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

      {!plan.possible && (
        <Card className="heal__stuck">
          <h2 className="card__title">Ways to unstick it</h2>
          {circle.noSwaps && (
            <>
              <p className="card__lede muted">
                “No swaps” stops two people buying for each other. With only {left} left, that may be what blocks every option.
              </p>
              <Button variant="secondary" block onClick={() => void check.run(() => setNoSwaps(circle.id, false))}>
                Allow swaps for this circle
              </Button>
            </>
          )}
          {circle.rules.length > 0 && (
            <>
              <p className="card__lede muted">A pair rule might be blocking it. You can edit rules while this repair is waiting.</p>
              <ButtonLink to={`/c/${circle.id}/rules`} variant="secondary" block>
                Edit pair rules ({circle.rules.length})
              </ButtonLink>
            </>
          )}
          {!circle.noSwaps && circle.rules.length === 0 && (
            <p className="card__lede muted">
              Private vetoes leave nobody free to take the gap. Ask people to loosen them, or ask {dropper ? firstName(dropper.name) : 'them'} if they can stay.
            </p>
          )}
        </Card>
      )}
    </Page>
  );
}
