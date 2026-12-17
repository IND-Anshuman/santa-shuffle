import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { AlertTriangle, Check, CircleDashed, Lock, ShieldCheck, Users, XCircle } from 'lucide-react';
import type { CircleStatus } from '../lib/types';
import { DRAW_STEPS } from '../lib/store';
import type { HealPlan } from '../lib/draw';

const statusCopy: Record<CircleStatus | 'reveal', { label: string; icon: React.ReactNode }> = {
  open: { label: 'Gathering', icon: <Users size={14} aria-hidden /> },
  drawing: { label: 'Drawing', icon: <CircleDashed size={14} aria-hidden /> },
  drawn: { label: 'Sealed', icon: <Lock size={14} aria-hidden /> },
  failed: { label: 'Needs a fix', icon: <AlertTriangle size={14} aria-hidden /> },
  reveal: { label: 'Reveal night', icon: <ShieldCheck size={14} aria-hidden /> },
};

export function StatusChip({ status }: { status: CircleStatus | 'reveal' }) {
  const s = statusCopy[status];
  return (
    <span className={`chip chip--${status}`}>
      {s.icon}
      {s.label}
    </span>
  );
}

export function DrawSteps({ step }: { step: number }) {
  return (
    <ol className="draw-steps" aria-label="Draw progress">
      {DRAW_STEPS.map((label, i) => {
        const state = i < step ? 'done' : i === step ? 'now' : 'next';
        return (
          <li key={label} className={`draw-steps__item draw-steps__item--${state}`} aria-current={state === 'now' ? 'step' : undefined}>
            <span className="draw-steps__bar" />
            <span className="draw-steps__label">
              {state === 'done' ? <Check size={14} aria-hidden /> : null}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function PrivacyMeter({ plan, names }: { plan: HealPlan; names: { id: string; changed: boolean }[] }) {
  if (!plan.possible) {
    return (
      <div className="meter meter--none">
        <XCircle size={18} aria-hidden />
        <p>No repair works with the current rules. Remove a pair rule and try again.</p>
      </div>
    );
  }
  const strength = plan.mode === 'full' ? 'strong' : plan.mode === 'splice' || plan.weak ? 'weak' : 'good';
  const coverText =
    plan.mode === 'full'
      ? 'Nothing leaks'
      : plan.mode === 'splice'
        ? 'No cover'
        : `1-in-${plan.coverOneIn} cover`;
  return (
    <div className={`meter meter--${strength}`}>
      <div className="meter__figures">
        <p className="meter__big num">
          {plan.notified}
          <span> of {plan.remaining}</span>
        </p>
        <p className="meter__caption">get a new person</p>
        <p className="meter__cover">
          {strength === 'weak' ? <AlertTriangle size={16} aria-hidden /> : <ShieldCheck size={16} aria-hidden />}
          {coverText}
        </p>
      </div>
      <ul className="meter__dots" aria-label={`${plan.notified} of ${plan.remaining} people notified`}>
        {names.map((n) => (
          <li key={n.id} className={n.changed ? 'is-on' : ''} />
        ))}
      </ul>
      <p className="meter__note">
        {plan.mode === 'splice' &&
          'Only one person changes, but they can work out who the dropout was buying for.'}
        {plan.mode === 'ripple' &&
          !plan.weak &&
          `The person who lost their match can’t tell which of ${plan.coverOneIn} recipients was the dropout’s.`}
        {plan.mode === 'ripple' &&
          plan.weak &&
          'Small circle: the cover is thin. A full redraw hides everything.'}
        {plan.mode === 'full' && 'Everyone gets a new person. Nothing about the old draw can be worked out.'}
      </p>
    </div>
  );
}

export function QrCode({ value, size = 168 }: { value: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current)
      void QRCode.toCanvas(ref.current, value, {
        width: size,
        margin: 1,
        color: { dark: '#1b1f35', light: '#ffffff' },
      });
  }, [value, size]);
  return <canvas ref={ref} width={size} height={size} role="img" aria-label="QR code for the invite link" />;
}

export function OtpInput({ length = 6, onComplete, disabled }: { length?: number; onComplete: (code: string) => void; disabled?: boolean }) {
  const [vals, setVals] = useState<string[]>(Array(length).fill(''));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const setAt = (i: number, v: string) => {
    const digits = v.replace(/\D/g, '');
    if (!digits) {
      const next = [...vals];
      next[i] = '';
      setVals(next);
      return;
    }
    const next = [...vals];
    let j = i;
    for (const d of digits) {
      if (j >= length) break;
      next[j++] = d;
    }
    setVals(next);
    refs.current[Math.min(j, length - 1)]?.focus();
    if (next.every(Boolean)) onComplete(next.join(''));
  };

  return (
    <div className="otp" role="group" aria-label="Sign-in code">
      {vals.map((v, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="otp__cell num"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          aria-label={`Digit ${i + 1}`}
          value={v}
          disabled={disabled}
          onChange={(e) => setAt(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !vals[i] && i > 0) refs.current[i - 1]?.focus();
          }}
        />
      ))}
    </div>
  );
}

/** How much of the shopping window is left, as a sled sliding along a track. */
export function ShipBy({ revealIso, days, bought }: { revealIso: string; days: number; bought: boolean }) {
  const reveal = new Date(`${revealIso}T00:00:00`);
  const ship = new Date(reveal);
  ship.setDate(ship.getDate() - days);
  const start = new Date(ship);
  start.setDate(start.getDate() - 21);
  const now = new Date();
  const total = ship.getTime() - start.getTime();
  const used = Math.min(1, Math.max(0, (now.getTime() - start.getTime()) / total));
  const left = Math.ceil((ship.getTime() - now.getTime()) / 86400000);
  const tone = bought ? 'done' : left <= 2 ? 'urgent' : left <= 6 ? 'soon' : 'calm';
  const text = bought
    ? 'Gift bought. Nice work, Santa.'
    : left > 1
      ? `${left} days left to ship`
      : left === 1
        ? 'Ship by tomorrow'
        : left === 0
          ? 'Ship today'
          : 'Shipping date has passed. Hand-deliver if you can.';
  return (
    <div className={`shipby shipby--${tone}`}>
      <div className="shipby__head">
        <span className="shipby__text">{text}</span>
      </div>
      <div className="shipby__track" aria-hidden>
        <motion.span
          className="shipby__fill"
          initial={{ width: 0 }}
          animate={{ width: `${(bought ? 1 : used) * 100}%` }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
        />
      </div>
    </div>
  );
}
