import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Bell, ChevronLeft, FlaskConical } from 'lucide-react';
import { LIVE, useStore } from '../lib/store';
import { Holly } from './postal';
import { NoticesSheet } from './NoticesSheet';
import { Backdrop } from './Scenery';
import { DemoSheet } from './DemoSheet';
import { GuideButton } from './Guide';

export function Page({
  title,
  back,
  children,
  action,
  wide,
}: {
  title?: ReactNode;
  back?: string | true;
  children: ReactNode;
  action?: ReactNode;
  wide?: boolean;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const meId = useStore((s) => s.meId);
  const notices = useStore((s) => s.notices);
  const unread = notices.filter((n) => n.userId === meId && !n.read).length;
  const [showNotices, setShowNotices] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  return (
    <div className={`page${action ? ' page--with-action' : ''}${wide ? ' page--wide' : ''}`}>
      <Backdrop />
      <header className="topbar">
        <div className="topbar__row">
          {back ? (
            <button
              className="icon-btn"
              aria-label="Back"
              onClick={() => (back === true ? navigate(-1) : navigate(back))}
            >
              <ChevronLeft size={22} aria-hidden />
            </button>
          ) : (
            <Link to="/" className="wordmark" aria-label="Santa Shuffle, home">
              <Holly size={28} onDark />
              Santa Shuffle
            </Link>
          )}
          {title && <p className="topbar__title">{title}</p>}
          <div className="topbar__tools">
            <GuideButton />
            {!LIVE && (
              <button className="icon-btn icon-btn--demo" onClick={() => setShowDemo(true)} aria-label="Demo controls">
                <FlaskConical size={19} aria-hidden />
              </button>
            )}
            {meId && (
              <button
                className="icon-btn"
                onClick={() => setShowNotices(true)}
                aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              >
                <Bell size={20} aria-hidden />
                {unread > 0 && <span className="badge num">{unread}</span>}
              </button>
            )}
          </div>
        </div>
      </header>

      <motion.main
        key={pathname}
        className="page__main"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </motion.main>

      {action && <div className="action-bar">{action}</div>}

      <NoticesSheet open={showNotices} onClose={() => setShowNotices(false)} />
      {!LIVE && <DemoSheet open={showDemo} onClose={() => setShowDemo(false)} />}
    </div>
  );
}
