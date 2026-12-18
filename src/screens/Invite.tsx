import { Copy, Link2Off, MessageCircle } from 'lucide-react';
import { LIVE } from '../lib/store';
import { budget, longDate, postmarkDate } from '../lib/format';
import { activeMembers } from '../lib/store';
import { Page } from '../components/Page';
import { Banner, Button, ButtonLink } from '../components/ui';
import { QrCode } from '../components/bits';
import { Postmark } from '../components/postal';
import { useToast } from '../components/Toast';
import { NotInCircle, useCircle } from './useCircle';

export default function Invite() {
  const { circle, me } = useCircle();
  const toast = useToast();
  if (!circle || !me) return <NotInCircle />;

  const link = `${window.location.origin}/join/${circle.id}#${circle.inviteToken}`;
  const message = `Secret Santa time! Join “${circle.name}” on Santa Shuffle. Budget ${budget(circle.budgetMin, circle.budgetMax, circle.currency)}, reveal on ${longDate(circle.revealDate)}. Nobody can peek at who drew whom.\n${link}`;
  const organizer = circle.members.find((m) => m.id === circle.organizerId);
  const closed = circle.status !== 'open';
  // The server returns the invite token once, when the circle is created, so
  // only the phone that created it can show the link.
  const lost = LIVE && !circle.inviteToken;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast('Link copied');
    } catch {
      toast('Copy didn’t work. Long-press the link instead.');
    }
  };

  return (
    <Page
      back={`/c/${circle.id}`}
      title={circle.name}
      action={
        <ButtonLink to={`/c/${circle.id}`} variant="primary" block>
          Go to the lobby
        </ButtonLink>
      }
    >
      <h1 className="screen-title">Invite your friends</h1>
      <p className="muted-night screen-lede">
        Share one link in your group chat. {activeMembers(circle).length} already in.
      </p>

      {closed ? (
        <Banner tone="warn" title="The invite link has closed">
          Names have been drawn, so nobody new can join this circle.
        </Banner>
      ) : lost ? (
        <Banner tone="info" title="The link lives on the phone that made this circle">
          For safety, the invite link is shown only once, when the circle is created. Share it from that phone, or start a new circle.
        </Banner>
      ) : (
        <div className="paper invite-card">
          <Postmark className="invite-card__mark" top={organizer?.city ?? 'Circle'} bottom={postmarkDate(circle.revealDate)} size={64} />
          <div className="invite-card__qr">
            <QrCode value={link} />
          </div>
          <p className="invite-card__caption">Scan with a phone camera to join</p>
          <p className="invite-card__link mono" title={link}>
            {link.replace(/^https?:\/\//, '')}
          </p>
          <div className="invite-card__actions">
            <a
              className="btn btn--whatsapp btn--block"
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={18} aria-hidden />
              <span>Share on WhatsApp</span>
            </a>
            <Button variant="ghost" block onClick={copy} icon={<Copy size={18} aria-hidden />}>
              Copy link
            </Button>
          </div>
          <p className="invite-card__note">
            <Link2Off size={14} aria-hidden /> The link stops working once you draw names.
          </p>
        </div>
      )}
    </Page>
  );
}
