import { Navigate } from 'react-router-dom';
import { Ban, ExternalLink, UserMinus } from 'lucide-react';
import { markBought, markShipped, myRecipient, useStore, wishlistKey } from '../lib/store';
import { budget, firstName, mediumDate, postmarkDate, shipByDate, linkHost } from '../lib/format';
import { Page } from '../components/Page';
import { ButtonLink, Card, SecretNote, Switch } from '../components/ui';
import { Postmark, Stamp } from '../components/postal';
import { SantaHat } from '../components/christmas';
import { ShipBy } from '../components/bits';
import { PostingAdvice, ShipmentForm } from '../components/Shipping';
import { postingLead, routeAdvice } from '../lib/route';
import { useToast } from '../components/Toast';
import { useAttempt } from '../lib/useAttempt';
import { NotInCircle, useCircle } from './useCircle';

export default function Santa() {
  const { circle, me, meId, isOrganizer, loading } = useCircle();
  const toast = useToast();
  const attempt = useAttempt();
  const recipient = useStore((s) => (circle ? myRecipient(s, circle.id) : null));
  const opened = useStore((s) => (circle ? !!s.opened[wishlistKey(circle.id, meId)] : false));
  const wish = useStore((s) => (circle && recipient ? s.wishlists[wishlistKey(circle.id, recipient.id)] : undefined));

  if (!circle || !me) return <NotInCircle loading={loading} />;
  if (!recipient || !opened) return <Navigate to={`/c/${circle.id}`} replace />;

  const name = firstName(recipient.name);
  const lead = postingLead(routeAdvice(me.city, recipient.city), circle.shipByDays);

  return (
    <Page back={`/c/${circle.id}`} title={circle.name}>
      <div className="santa-head">
        <div className="santa-head__stamp">
          <SantaHat size={52} />
          <Stamp id={recipient.id} name={recipient.name} city={recipient.city} size={88} tilt={-4} label={`${recipient.name}, ${recipient.city}`} />
          <Postmark className="santa-head__mark" top={recipient.city} bottom={postmarkDate(circle.revealDate)} size={72} tone="ink" />
        </div>
        <h1 className="santa-head__name">
          <span className="lead">You’re Santa for</span>
          {recipient.name}
        </h1>
        <p className="muted-night">{recipient.city}</p>
      </div>

      <dl className="facts facts--night">
        <div>
          <dt>Budget</dt>
          <dd className="num">{budget(circle.budgetMin, circle.budgetMax, circle.currency)}</dd>
        </div>
        <div>
          <dt>Ship by</dt>
          <dd>{shipByDate(circle.revealDate, lead)}</dd>
        </div>
        <div>
          <dt>Reveal</dt>
          <dd>{mediumDate(circle.revealDate)}</dd>
        </div>
      </dl>
      <ShipBy revealIso={circle.revealDate} days={lead} bought={!!me.boughtAt} />
      <PostingAdvice circle={circle} from={me.city} to={recipient.city} />

      <Card>
        <h2 className="card__title">{name}’s wishlist</h2>
        {wish?.items.length ? (
          <ul className="wish-list wish-list--read">
            {wish.items.map((it) => (
              <li key={it.id} className="wish">
                <div className="wish__text">
                  <p className="wish__title">{it.title}</p>
                  {it.note && <p className="wish__note">{it.note}</p>}
                  {it.link && (
                    <a className="wish__link" href={it.link} target="_blank" rel="noreferrer">
                      <ExternalLink size={13} aria-hidden /> {linkHost(it.link)}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            {name} hasn’t added ideas yet. You’ll see them here as soon as they do, and they won’t know you looked.
          </p>
        )}
        {wish?.neverBuy.length ? (
          <>
            <h3 className="card__subtitle">Please don’t buy</h3>
            <ul className="tags">
              {wish.neverBuy.map((n) => (
                <li key={n} className="tag tag--static">
                  <Ban size={13} aria-hidden /> {n}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </Card>

      <Card>
        <Switch
          id="bought"
          checked={!!me.boughtAt}
          onChange={(v) => {
            void attempt.run(async () => {
              await markBought(circle.id, v);
              toast(v ? 'Marked as bought' : 'Unmarked');
            });
          }}
          label="I’ve bought it"
          hint="If someone drops out later, we won’t move you to a new person."
        />
        <Switch
          id="shipped"
          checked={!!me.shippedAt}
          disabled={!me.boughtAt}
          onChange={(v) => {
            void attempt.run(async () => {
              await markShipped(circle.id, v);
              toast(v ? 'Marked as shipped' : 'Unmarked');
            });
          }}
          label="I’ve shipped it"
          hint={
            me.boughtAt
              ? `Posted it, or handed it to a courier, addressed to ${name}. Then add how it’s travelling and a receipt photo.`
              : 'Tick “I’ve bought it” first.'
          }
        />
        {me.shippedAt && <ShipmentForm circle={circle} me={me} name={name} />}
      </Card>

      <SecretNote>{name} doesn’t know it’s you. Keep it that way until reveal night.</SecretNote>

      {!isOrganizer && (
        <ButtonLink to={`/c/${circle.id}/leave`} variant="quiet" icon={<UserMinus size={16} aria-hidden />}>
          I can’t make it
        </ButtonLink>
      )}
    </Page>
  );
}
