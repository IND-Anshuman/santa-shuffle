import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Link2, Plus, X } from 'lucide-react';
import { activeMembers, addRule, removeRule, setNoSwaps, useStore } from '../lib/store';
import type { RuleLabel } from '../lib/types';
import { Page } from '../components/Page';
import { Button, ButtonLink, Card, Field, Select, Switch } from '../components/ui';
import { Stamp } from '../components/postal';
import { useAttempt } from '../lib/useAttempt';
import { NotInCircle, useCircle } from './useCircle';

const LABELS: RuleLabel[] = ['couple', 'housemates', 'family'];

export default function Rules() {
  const { circle, isOrganizer, loading } = useCircle();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [label, setLabel] = useState<RuleLabel>('couple');
  const [error, setError] = useState('');
  const attempt = useAttempt();
  const repairWaiting = useStore((s) => (circle ? !!s.pending[circle.id] : false));

  if (!circle) return <NotInCircle loading={loading} />;
  if (!isOrganizer) return <Navigate to={`/c/${circle.id}`} replace />;

  const members = activeMembers(circle);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? 'Someone';
  const editable = circle.status === 'open' || circle.status === 'failed' || repairWaiting;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!a || !b) return setError('Pick two people.');
    if (a === b) return setError('Pick two different people.');
    if (circle.rules.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)))
      return setError('Those two are already linked.');
    setError('');
    void attempt.run(async () => {
      await addRule(circle.id, a, b, label);
      setA('');
      setB('');
    });
  };

  return (
    <Page
      back={`/c/${circle.id}`}
      title={circle.name}
      action={
        <ButtonLink to={`/c/${circle.id}`} variant="primary" block>
          Done
        </ButtonLink>
      }
    >
      <h1 className="screen-title">Pair rules</h1>
      <p className="muted-night screen-lede">
        People linked here never draw each other. Use it for couples, housemates and family who already swap gifts.
      </p>

      <Card>
        {circle.rules.length === 0 ? (
          <p className="muted">No rules yet. Anyone can draw anyone.</p>
        ) : (
          <ul className="rules">
            {circle.rules.map((r) => (
              <li key={r.id} className="rule">
                <span className="rule__pair">
                  <Stamp id={r.a} name={name(r.a)} size={26} tilt={-4} />
                  <Link2 size={14} aria-hidden className="rule__link" />
                  <Stamp id={r.b} name={name(r.b)} size={26} tilt={4} />
                </span>
                <span className="rule__text">
                  {name(r.a)} &amp; {name(r.b)}
                  <span className="rule__label">{r.label}</span>
                </span>
                {editable && (
                  <button className="icon-btn icon-btn--ink" onClick={() => void attempt.run(() => removeRule(circle.id, r.id))} aria-label={`Remove rule for ${name(r.a)} and ${name(r.b)}`}>
                    <X size={18} aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {editable && (
          <form className="rule-add" onSubmit={add} noValidate>
            <div className="row-2">
              <Field label="Person" htmlFor="ra">
                <Select id="ra" value={a} onChange={(e) => setA(e.target.value)}>
                  <option value="">Choose…</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="and" htmlFor="rb">
                <Select id="rb" value={b} onChange={(e) => setB(e.target.value)}>
                  <option value="">Choose…</option>
                  {members.filter((m) => m.id !== a).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="segmented" role="radiogroup" aria-label="They are">
              {LABELS.map((l) => (
                <button type="button" key={l} role="radio" aria-checked={label === l} className={label === l ? 'is-on' : ''} onClick={() => setLabel(l)}>
                  {l}
                </button>
              ))}
            </div>
            {error && <p className="field__error" role="alert">{error}</p>}
            <Button type="submit" variant="ghost" loading={attempt.busy} icon={<Plus size={18} aria-hidden />}>
              Add rule
            </Button>
          </form>
        )}
      </Card>

      <Card>
        <Switch
          id="noswaps-rules"
          checked={circle.noSwaps}
          onChange={(v) => editable && void attempt.run(() => setNoSwaps(circle.id, v))}
          label="No swaps"
          hint="Two people never end up buying for each other."
        />
        <p className="field__hint">The two people named in a rule can see it. Private vetoes are separate and nobody sees them, you included.</p>
      </Card>
    </Page>
  );
}
