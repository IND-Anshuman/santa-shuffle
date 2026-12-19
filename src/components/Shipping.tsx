import { useEffect, useRef, useState } from 'react';
import { BellRing, Camera, Check, Circle as Dot, Copy, ExternalLink, PackageCheck, Receipt, Trash2, Truck } from 'lucide-react';
import { activeMembers, isRevealOpen, loadProof, loadShipments, markReceived, markShipped, remindShippers, saveProof } from '../lib/store';
import { COURIERS, TRACKING_MAX, cleanTracking, courierLabel, shipCount, trackingSite, type ShipmentView } from '../lib/shipping';
import { shrinkPhoto } from '../lib/photo';
import { routeAdvice, postingLead } from '../lib/route';
import { firstName, shipByDate } from '../lib/format';
import type { Circle, Member } from '../lib/types';
import { useAttempt } from '../lib/useAttempt';
import { Button, Card, Field, Select, Switch, TextInput } from './ui';
import { Stamp } from './postal';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

export function PostingAdvice({ circle, from, to }: { circle: Circle; from: string; to: string }) {
  const advice = routeAdvice(from, to);
  if (!advice) return null;
  const lead = postingLead(advice, circle.shipByDays);
  const by = shipByDate(circle.revealDate, lead);
  const trip = advice.km < 30 ? `You’re both in ${advice.to}` : `${advice.from} to ${advice.to} is about ${advice.km.toLocaleString('en-IN')} km`;
  return (
    <p className="ship-advice">
      <Truck size={16} aria-hidden />
      <span>
        {trip}. A courier usually takes about {advice.days} days, so post it by <strong>{by}</strong>.
      </span>
    </p>
  );
}

export function TrackParcel({ courier, trackingId }: { courier?: string; trackingId?: string }) {
  const toast = useToast();
  if (!trackingId) return null;
  const site = trackingSite(courier);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(trackingId);
      toast('Tracking number copied');
    } catch {
      toast(`Tracking number: ${trackingId}`);
    }
  };
  return (
    <div className="track">
      <Button type="button" variant="ghost" icon={<Copy size={15} aria-hidden />} onClick={() => void copy()}>
        Copy number
      </Button>
      {site && (
        <a
          className="btn btn--ghost"
          href={site}
          target="_blank"
          rel="noreferrer"
          onClick={() => void copy()}
        >
          <ExternalLink size={15} aria-hidden />
          <span>Track on {courierLabel(courier)}</span>
        </a>
      )}
    </div>
  );
}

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
    <div className="ship-form">
      <form
        className="ship-form__details"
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
            label="Tracking or order number (optional)"
            htmlFor="tracking"
            hint={`It’s on the courier slip or the shop’s order page. Only you see it before reveal night. After that, ${name} and the organizer can see it too.`}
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
        <Button type="submit" variant="secondary" disabled={!courier || !dirty} loading={attempt.busy}>
          {me.courier && !dirty ? 'Saved' : 'Save details'}
        </Button>
        {me.courier && !dirty && (
          <p className="field__hint ship-form__saved">
            <Check size={14} aria-hidden /> {courierLabel(me.courier)}
            {me.trackingId ? ` · ${me.trackingId}` : ''}
          </p>
        )}
      </form>
      {me.courier && !dirty && <TrackParcel courier={me.courier} trackingId={me.trackingId} />}
      <ProofPicker circle={circle} me={me} name={name} />
    </div>
  );
}

function ProofPicker({ circle, me, name }: { circle: Circle; me: Member; name: string }) {
  const attempt = useAttempt();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!me.proofAt) return setPreview(null);
    let live = true;
    loadProof(circle.id, me.id)
      .then((url) => live && setPreview(url))
      .catch(() => live && setPreview(null));
    return () => {
      live = false;
    };
  }, [circle.id, me.id, me.proofAt]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    let photo;
    try {
      photo = await shrinkPhoto(file);
    } catch {
      toast('We couldn’t read that photo. Try a screenshot or a JPG.');
      return;
    }
    await attempt.run(async () => {
      await saveProof(circle.id, photo);
      setPreview(`data:${photo.type};base64,${photo.image}`);
      toast('Receipt photo saved');
    });
  };

  return (
    <div className="proof">
      <p className="field__label">Receipt photo</p>
      {preview ? (
        <img className="proof__img" src={preview} alt="Your receipt photo" />
      ) : (
        <p className="field__hint">
          A photo of the courier slip, or a screenshot of the shop’s “shipped” page. The organizer only sees that you added one.
          After reveal night they and {name} can open it.
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="visually-hidden"
        aria-label="Choose a receipt photo"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <div className="proof__actions">
        <Button
          type="button"
          variant="secondary"
          icon={<Camera size={16} aria-hidden />}
          loading={attempt.busy}
          onClick={() => input.current?.click()}
        >
          {me.proofAt ? 'Change photo' : 'Add a photo'}
        </Button>
        {me.proofAt && (
          <Button
            type="button"
            variant="quiet"
            icon={<Trash2 size={16} aria-hidden />}
            disabled={attempt.busy}
            onClick={() =>
              void attempt.run(async () => {
                await saveProof(circle.id, null);
                toast('Photo removed');
              })
            }
          >
            Remove
          </Button>
        )}
      </div>
    </div>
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
        hint="Tick this when the parcel reaches you, before reveal night if you can. The organizer sees that it arrived, never who sent it."
      />
    </Card>
  );
}

/**
 * The organizer's checklist: who has posted a gift, and who has got theirs.
 * It lists each person's own ticks. It can't tell you who sends to whom, so
 * the draw stays secret.
 */
export function GiftProgress({ circle }: { circle: Circle }) {
  const attempt = useAttempt();
  const toast = useToast();
  const members = activeMembers(circle);
  const n = shipCount(members);
  const waiting = n.total - n.shipped;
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
            <Tick on={!!m.proofAt} label="Receipt" />
            <Tick on={!!m.receivedAt} label="Arrived" />
          </li>
        ))}
      </ul>
      <p className="field__hint">
        “Posted” and “Receipt” come from the sender. “Arrived” comes from the person receiving it. If a gift is posted but never
        arrives, you’ll see it here.
      </p>
      {waiting > 0 && !isRevealOpen(circle) && (
        <Button
          variant="secondary"
          icon={<BellRing size={16} aria-hidden />}
          loading={attempt.busy}
          onClick={() =>
            void attempt.run(async () => {
              const sent = await remindShippers(circle.id);
              toast(sent === 1 ? 'Reminder sent to 1 person' : `Reminder sent to ${sent} people`);
            })
          }
        >
          Remind the {waiting === 1 ? 'one person' : `${waiting} people`} who haven’t posted
        </Button>
      )}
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

export function ShipmentLog({ circle, meId }: { circle: Circle; meId: string }) {
  const [rows, setRows] = useState<ShipmentView[] | null>(null);
  const [photo, setPhoto] = useState<{ url: string; title: string } | null>(null);
  const attempt = useAttempt();

  useEffect(() => {
    let live = true;
    loadShipments(circle.id)
      .then((r) => live && setRows(r))
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [circle.id]);

  if (!rows?.length) return null;
  const nameOf = (id?: string) => firstName(circle.members.find((m) => m.id === id)?.name ?? 'Someone');
  return (
    <Card>
      <h2 className="card__title">
        <Truck size={18} aria-hidden /> How the gifts travelled
      </h2>
      <ul className="ship-log">
        {rows.map((r) => {
          const who = r.giverId === meId ? 'You' : nameOf(r.giverId);
          const to = r.recipientId === meId ? 'you' : r.recipientId ? nameOf(r.recipientId) : 'their person';
          const title = `${who} to ${to}`;
          return (
            <li key={r.giverId} className="ship-log__row">
              <p className="ship-log__who">{title}</p>
              <p className="field__hint">
                {courierLabel(r.courier) ?? 'Posted'}
                {r.trackingId ? ` · ${r.trackingId}` : ''}
              </p>
              <div className="track">
                <TrackParcel courier={r.courier} trackingId={r.trackingId} />
                {r.proofAt && (
                  <Button
                    type="button"
                    variant="ghost"
                    icon={<Receipt size={15} aria-hidden />}
                    loading={attempt.busy}
                    onClick={() =>
                      void attempt.run(async () => setPhoto({ url: await loadProof(circle.id, r.giverId), title }))
                    }
                  >
                    See receipt
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Sheet open={!!photo} onClose={() => setPhoto(null)} title={photo?.title ?? ''}>
        {photo && <img className="proof__img proof__img--large" src={photo.url} alt={`Receipt photo, ${photo.title}`} />}
      </Sheet>
    </Card>
  );
}
