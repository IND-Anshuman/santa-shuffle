import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { MailX } from 'lucide-react';
import { LIVE, useStore } from '../lib/store';
import { refreshCircle } from '../lib/live';
import { Page } from '../components/Page';
import { WaxSeal } from '../components/postal';
import { ButtonLink } from '../components/ui';

export function useCircle() {
  const { id = '' } = useParams();
  const circle = useStore((s) => s.circles.find((c) => c.id === id));
  const meId = useStore((s) => s.meId)!;
  const sync = useStore((s) => s.synced[id]);
  const me = circle?.members.find((m) => m.id === meId && !m.leftAt);

  // Live: read this circle fresh whenever its screen opens, and keep it fresh
  // while someone else's actions (a join, a draw, a dropout) are likely.
  useEffect(() => {
    if (!LIVE || !id) return;
    void refreshCircle(id, true).catch(() => {});
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshCircle(id, true).catch(() => {});
    }, 6000);
    return () => window.clearInterval(t);
  }, [id]);

  return {
    id,
    circle,
    meId,
    me,
    loading: LIVE && !circle && sync !== 'missing',
    isOrganizer: !!circle && circle.organizerId === meId,
  };
}

export function NotInCircle({ loading }: { loading?: boolean }) {
  if (loading) {
    return (
      <Page back="/">
        <div className="empty empty--night" role="status">
          <WaxSeal size={72} />
          <p className="muted-night">Opening your circle…</p>
        </div>
      </Page>
    );
  }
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
