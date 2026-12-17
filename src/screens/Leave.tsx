import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserMinus } from 'lucide-react';
import { leaveCircle } from '../lib/store';
import { firstName } from '../lib/format';
import { Page } from '../components/Page';
import { Banner, Button, ButtonLink, Card } from '../components/ui';
import { Sheet } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { NotInCircle, useCircle } from './useCircle';

export default function Leave() {
  const { circle, me, isOrganizer } = useCircle();
  const navigate = useNavigate();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  if (!circle || !me) return <NotInCircle />;

  const drawn = circle.status === 'drawn';
  const organizer = circle.members.find((m) => m.id === circle.organizerId);

  if (isOrganizer) {
    return (
      <Page back={`/c/${circle.id}`} title={circle.name}>
        <h1 className="screen-title">You’re the organizer</h1>
        <Banner tone="info">
          The organizer can’t drop out of their own circle in this version. Ask a friend to start a new circle if plans change.
        </Banner>
      </Page>
    );
  }

  return (
    <Page
      back={`/c/${circle.id}`}
      title={circle.name}
      action={
        <Button variant="wax" block onClick={() => setConfirm(true)} icon={<UserMinus size={18} aria-hidden />}>
          I can’t make it
        </Button>
      }
    >
      <h1 className="screen-title">Can’t make it this year?</h1>
      <p className="muted-night screen-lede">That’s fine. Here’s what happens.</p>

      <Card>
        {drawn ? (
          <ol className="steps-list">
            <li>
              <strong>{organizer ? firstName(organizer.name) : 'The organizer'} gets a notice</strong> and chooses how to repair the draw.
            </li>
            <li>
              <strong>Your Santa gets a new person.</strong> Usually a couple of others are quietly reshuffled too, so nobody can tell who you were buying for.
            </li>
            <li>
              <strong>Your recipient still gets a gift</strong> from someone else.
            </li>
          </ol>
        ) : (
          <p>You’ll be taken out of the circle. Names haven’t been drawn yet, so nobody else is affected.</p>
        )}
      </Card>

      {me.boughtAt && (
        <Banner tone="warn" title="You marked your gift as bought">
          You can still drop out. Keep the gift, or pass it on to your recipient another way.
        </Banner>
      )}

      <ButtonLink to={`/c/${circle.id}`} variant="quiet">
        Never mind, I’m staying
      </ButtonLink>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Drop out of this circle?">
        <p className="sheet__text">
          {drawn ? 'The organizer will be asked to repair the draw. You can’t undo this.' : 'You can rejoin with the invite link until names are drawn.'}
        </p>
        <Button
          variant="wax"
          block
          onClick={() => {
            leaveCircle(circle.id);
            setConfirm(false);
            toast(drawn ? 'Done. The organizer has been told.' : 'You’ve left the circle.');
            navigate(drawn ? `/c/${circle.id}` : '/', { replace: true });
          }}
        >
          Yes, drop out
        </Button>
      </Sheet>
    </Page>
  );
}
