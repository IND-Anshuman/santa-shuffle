import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Mail, Package, RefreshCw, UserMinus, UserPlus, Lock } from 'lucide-react';
import { markNoticesRead, useStore } from '../lib/store';
import { timeAgo } from '../lib/format';
import type { NoticeKind } from '../lib/types';
import { Sheet } from './Sheet';

const icons: Record<NoticeKind, React.ReactNode> = {
  'envelope-ready': <Mail size={18} aria-hidden />,
  'recipient-changed': <RefreshCw size={18} aria-hidden />,
  dropout: <UserMinus size={18} aria-hidden />,
  'draw-failed': <AlertTriangle size={18} aria-hidden />,
  'veto-relax': <Lock size={18} aria-hidden />,
  joined: <UserPlus size={18} aria-hidden />,
  'ship-reminder': <Package size={18} aria-hidden />,
};

export function NoticesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const meId = useStore((s) => s.meId);
  const all = useStore((s) => s.notices);
  const mine = all.filter((n) => n.userId === meId);
  const navigate = useNavigate();

  const unreadIds = mine.filter((n) => !n.read).map((n) => n.id).join(',');
  useEffect(() => {
    if (!open || !unreadIds) return;
    const t = window.setTimeout(() => markNoticesRead(unreadIds.split(',')), 1200);
    return () => window.clearTimeout(t);
  }, [open, unreadIds]);

  return (
    <Sheet open={open} onClose={onClose} title="Notifications" drawer>
      {mine.length === 0 ? (
        <p className="muted">Nothing yet. You'll hear here when your envelope is ready.</p>
      ) : (
        <ul className="notices">
          {mine.map((n) => (
            <li key={n.id}>
              <button
                className={`notice notice--${n.kind}${n.read ? '' : ' is-unread'}`}
                onClick={() => {
                  onClose();
                  navigate(n.kind === 'dropout' ? `/c/${n.circleId}/heal` : `/c/${n.circleId}`);
                }}
              >
                <span className="notice__icon">{icons[n.kind]}</span>
                <span className="notice__text">
                  {n.text}
                  <span className="notice__time">{timeAgo(n.createdAt)}</span>
                </span>
                {!n.read && <span className="notice__dot" aria-label="Unread" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
