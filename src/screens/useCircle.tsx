import { useParams } from 'react-router-dom';
import { MailX } from 'lucide-react';
import { useStore } from '../lib/store';
import { Page } from '../components/Page';
import { ButtonLink } from '../components/ui';

export function useCircle() {
  const { id = '' } = useParams();
  const circle = useStore((s) => s.circles.find((c) => c.id === id));
  const meId = useStore((s) => s.meId)!;
  const me = circle?.members.find((m) => m.id === meId && !m.leftAt);
  return {
    id,
    circle,
    meId,
    me,
    isOrganizer: !!circle && circle.organizerId === meId,
  };
}

export function NotInCircle() {
  return (
    <Page back="/">
      <div className="empty">
        <MailX size={40} aria-hidden className="empty__icon" />
        <h1>This circle isn't on your list</h1>
        <p className="muted">It may have been deleted, or you haven't joined it. Ask the organizer for the invite link.</p>
        <ButtonLink to="/" variant="primary">
          Back to my circles
        </ButtonLink>
      </div>
    </Page>
  );
}
