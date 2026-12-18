import { useState } from 'react';
import { Check, Circle as Dot, PackageCheck } from 'lucide-react';
import { activeMembers, markReceived, markShipped } from '../lib/store';
import { COURIERS, TRACKING_MAX, cleanTracking, courierLabel, shipCount } from '../lib/shipping';
import type { Circle, Member } from '../lib/types';
import { useAttempt } from '../lib/useAttempt';
import { Button, Card, Field, Select, Switch, TextInput } from './ui';
import { Stamp } from './postal';
import { useToast } from './Toast';

/** The Santa says how the gift travelled. Shown once "I've shipped it" is on. */
export function ShipmentForm({ circle, me, name }: { circle: Circle; me: Member; name: string }) {
  const attempt = useAttempt();
  const toast = useToast();
  const [courier, setCourier] = useState(me.courier ?? '');
  const [tracking, setTracking] = useState(me.trackingId ?? '');
  const tracked = COURIERS.find((c) => c.id === courier)?.tracked ?? false;
  const cleaned = tracked ? cleanTracking(tracking) : undefined;
  const dirty = courier !== (me.courier ?? '') || (cleaned ?? '') !== (me.trackingId ?? '');

  return (
    <form
      className="ship-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!courier) return;
        void attempt.run(async () => {
          await markShipped(circle.id, true, { courier, trackingId: cleaned });
          toast('Shipping details saved');
        });
      }}
    >
      <Field label="How is it getting to them?" htmlFor="courier">
        <Select id="courier" value={courier} onChange={(e) => setCourier(e.target.value)}>
          <option value="" disabled>
            Choose one
          </option>
          {COURIERS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
      </Field>
      {tracked && (
        <Field
          label="Tracking number (optional)"
          htmlFor="tracking"
          hint={`Only you see this. ${name} and the organizer never do.`}
        >
          <TextInput
            id="tracking"
            value={tracking}
            maxLength={TRACKING_MAX}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(e) => setTracking(e.target.value)}
          />
        </Field>
      )}
      <Button type="submit" variant="secondary" disabled={!courier || !dirty || attempt.busy}>
        {me.courier && !dirty ? 'Saved' : 'Save details'}
      </Button>
      {me.courier && !dirty && (
        <p className="field__hint ship-form__saved">
          <Check size={14} aria-hidden /> {courierLabel(me.courier)}
          {me.trackingId ? ` · ${me.trackingId}` : ''}
        </p>
      )}
    </form>
  );
}

/** The recipient confirms their gift arrived. It never says who it was from. */
export function ReceivedSwitch({ circle, me }: { circle: Circle; me: Member }) {
  const attempt = useAttempt();
  const toast = useToast();
  return (
    <Card>
      <Switch
        id="received"
        checked={!!me.receivedAt}
        onChange={(v) => {
          void attempt.run(async () => {
            await markReceived(circle.id, v);
            toast(v ? 'Marked as received. Thanks!' : 'Unmarked');
          });
        }}
        label="My gift has arrived"
        hint="The organizer sees that it arrived, never who sent it."
      />
    </Card>
  );
}

/**
 * The organizer's checklist: who has posted a gift, and who has got theirs.
 * It lists each person's own two ticks. It can't tell you who sends to whom, so
 * the draw stays secret. It needs per-person data the live server doesn't send
 * yet, so it only appears where that data exists.
 */
export function GiftProgress({ circle }: { circle: Circle }) {
  const members = activeMembers(circle);
  const n = shipCount(members);
  return (
    <Card>
      <h2 className="card__title">
        <PackageCheck size={18} aria-hidden /> Gifts on the way
      </h2>
      <p className="gifts__sum num">
        {n.shipped} of {n.total} posted · {n.received} of {n.total} arrived
      </p>
      <ul className="gifts">
        {members.map((m) => (
          <li key={m.id} className="gifts__row">
            <Stamp id={m.id} name={m.name} size={26} />
            <span className="gifts__name">{m.name}</span>
            <Tick on={!!m.shippedAt} label="Posted" />
            <Tick on={!!m.receivedAt} label="Arrived" />
          </li>
        ))}
      </ul>
      <p className="field__hint">
        “Posted” is the sender ticking it. “Arrived” is the person receiving it. If a gift is posted but never arrives, you’ll
        see it here.
      </p>
    </Card>
  );
}

function Tick({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={`gifts__tick${on ? ' gifts__tick--on' : ''}`}>
      {on ? <Check size={14} aria-hidden /> : <Dot size={10} aria-hidden />}
      <span className="gifts__tick-label">{label}</span>
      <span className="visually-hidden">{on ? 'yes' : 'not yet'}</span>
    </span>
  );
}
