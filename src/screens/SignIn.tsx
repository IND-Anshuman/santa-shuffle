import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { LIVE, getState, signIn } from '../lib/store';
import { explain, finishSignIn, startSignIn, type SignInStep } from '../lib/api';
import { boot } from '../lib/live';
import { WaxSeal } from '../components/postal';
import { SkyScene } from '../components/christmas';
import { Backdrop } from '../components/Scenery';
import { Button, Field, TextInput } from '../components/ui';
import { OtpInput } from '../components/bits';
import { GuideButton } from '../components/Guide';

export default function SignIn() {
  const location = useLocation();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [route, setRoute] = useState<SignInStep>('sign-in');

  const inviteId = location.pathname.startsWith('/join/') ? location.pathname.split('/')[2] : null;
  const invited = inviteId ? getState().circles.find((c) => c.id === inviteId) : undefined;

  const sendCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('That email doesn’t look right. Check for a missing @ or dot.');
      return;
    }
    setError('');
    setBusy(true);
    if (!LIVE) {
      window.setTimeout(() => {
        setBusy(false);
        setStep('code');
      }, 500);
      return;
    }
    startSignIn(email.trim().toLowerCase())
      .then(async (next) => {
        if (next === 'done') return boot();
        setRoute(next);
        setCodeError('');
        setStep('code');
      })
      .catch((err) => setError(explain(err)))
      .finally(() => setBusy(false));
  };

  const verify = (code: string) => {
    setBusy(true);
    setCodeError('');
    if (!LIVE) {
      window.setTimeout(() => signIn(email), 500);
      return;
    }
    finishSignIn(route, email.trim().toLowerCase(), code)
      .then(() => boot())
      .catch((err) => {
        setCodeError(explain(err));
        setBusy(false);
      });
  };

  return (
    <div className="signin">
      <Backdrop />
      <SkyScene height={380} className="signin__sky">
        <WaxSeal size={84} />
        <h1>Santa Shuffle</h1>
        <p>
          {invited ? (
            <>
              You’re invited to <strong>{invited.name}</strong>. Sign in to join.
            </>
          ) : (
            'Secret Santa for friends in different cities. Nobody can peek at who drew whom.'
          )}
        </p>
      </SkyScene>

      <div className="paper card signin__card">
        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, x: step === 'email' ? -30 : 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: step === 'email' ? 30 : -30 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        >
        {step === 'email' ? (
          <form onSubmit={sendCode} noValidate>
            <Field label="Your email" htmlFor="email" error={error} hint="We’ll send a 6-digit code. No password.">
              <TextInput
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!error}
                aria-describedby={error ? 'email-error' : 'email-hint'}
                autoFocus
              />
            </Field>
            <Button type="submit" variant="primary" block loading={busy} icon={<ArrowRight size={18} aria-hidden />}>
              Send my code
            </Button>
            {!LIVE && (
              <p className="signin__demo">
                Demo: try <button type="button" className="link" onClick={() => setEmail('aarav@example.com')}>aarav@example.com</button>, any code works.
              </p>
            )}
          </form>
        ) : (
          <div>
            <p className="signin__sent">
              Code sent to <strong>{email}</strong>.{' '}
              <button className="link" onClick={() => setStep('email')}>
                Change
              </button>
            </p>
            <OtpInput onComplete={verify} disabled={busy} />
            {codeError && <p className="field__error" role="alert">{codeError}</p>}
            <p className="field__hint">{busy ? 'Checking…' : 'It can take a minute to arrive. Check spam too.'}</p>
          </div>
        )}
        </motion.div>
        </AnimatePresence>
      </div>
      <div className="signin__guide">
        <GuideButton className="link">New here? See how it works</GuideButton>
      </div>
    </div>
  );
}
