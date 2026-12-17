import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { LIVE, createCircle, useStore } from '../lib/store';
import { budget, postmarkDate, shortDate, todayIso, daysUntil, shipByDate, shipDaysFor } from '../lib/format';
import { useAttempt } from '../lib/useAttempt';
import { Page } from '../components/Page';
import { Button, Card, Field, Select, Switch, TextInput } from '../components/ui';
import { Postmark, Stamp } from '../components/postal';
import { Gift } from '../components/christmas';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

const STEPS = [
  { title: 'Name your circle', lede: 'One circle is one Secret Santa group.' },
  { title: 'Set the budget', lede: 'Everyone spends inside the same range, so nobody feels awkward.' },
  { title: 'Pick reveal night', lede: 'Gifts arrive before it. Everyone finds out who their Santa was on the night.' },
];

const BUDGETS: [number, number][] = [
  [300, 700],
  [500, 1000],
  [1000, 2000],
];

function festiveDates() {
  const y = Number(todayIso().slice(0, 4));
  const today = todayIso();
  return [
    { label: 'Christmas Eve', iso: `${y}-12-24` },
    { label: 'Christmas Day', iso: `${y}-12-25` },
    { label: 'New Year’s Eve', iso: `${y}-12-31` },
  ].filter((d) => d.iso > today);
}

/** Tells the organizer when gifts must ship, and warns when that's tight. */
function shipHint(reveal: string): string | undefined {
  if (!reveal || reveal <= todayIso()) return undefined;
  const left = daysUntil(reveal);
  // The real backend always sets a 7-day ship-by window.
  const days = LIVE ? 7 : shipDaysFor(reveal);
  if (LIVE && left <= days) {
    return `That’s too close to ship gifts, which are due ${days} days before reveal night. Pick a date at least ${days + 2} days away, or agree to hand gifts over in person.`;
  }
  if (days === 0) return `That’s very soon. Gifts will need to be handed over or arrive by ${shipByDate(reveal, 0)}.`;
  if (days < 5) return `Gifts ship by ${shipByDate(reveal, days)}. That’s only ${left - days} ${left - days === 1 ? 'day' : 'days'} to shop, so tell everyone early.`;
  return `Gifts ship by ${shipByDate(reveal, days)}, ${days} days before reveal night.`;
}

export default function NewCircle() {
  const navigate = useNavigate();
  const meId = useStore((s) => s.meId);
  const attempt = useAttempt();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [form, setForm] = useState({
    name: '',
    myName: '',
    myCity: '',
    budgetMin: '500',
    budgetMax: '1000',
    currency: 'INR',
    revealDate: festiveDates()[0]?.iso ?? '',
    noSwaps: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const check = (s: number) => {
    const err: Record<string, string> = {};
    if (s === 0) {
      if (!form.name.trim()) err.name = 'Give the circle a name people will recognise.';
      if (!form.myName.trim()) err.myName = 'Add your name.';
      if (!form.myCity.trim()) err.myCity = 'Add your city.';
    }
    if (s === 1) {
      const min = Number(form.budgetMin);
      const max = Number(form.budgetMax);
      if (!(min > 0) || !(max > 0)) err.budget = 'Enter both amounts.';
      else if (min > max) err.budget = 'The lowest amount is higher than the highest.';
    }
    if (s === 2 && (!form.revealDate || form.revealDate <= todayIso())) err.revealDate = 'Pick a date after today.';
    setErrors(err);
    return Object.keys(err).length === 0;
  };

  const go = (to: number) => {
    setDir(to > step ? 1 : -1);
    setStep(to);
    window.scrollTo({ top: 0 });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!check(step)) return;
    if (step < STEPS.length - 1) return go(step + 1);
    void attempt.run(async () => {
      const c = await createCircle({ ...form, budgetMin: Number(form.budgetMin), budgetMax: Number(form.budgetMax) });
      navigate(`/c/${c.id}/invite`, { replace: true });
    });
  };

  const last = step === STEPS.length - 1;
  const min = Number(form.budgetMin) || 0;
  const max = Number(form.budgetMax) || 0;

  return (
    <Page
      back="/"
      title="New circle"
      action={
        <div className="wizard__actions">
          {step > 0 && (
            <Button variant="secondary" type="button" onClick={() => go(step - 1)} icon={<ArrowLeft size={18} aria-hidden />}>
              Back
            </Button>
          )}
          <Button
            variant="primary"
            block
            type="submit"
            loading={attempt.busy}
            form="new-circle"
            icon={last ? <Check size={18} aria-hidden /> : <ArrowRight size={18} aria-hidden />}
          >
            {last ? 'Create circle' : 'Next'}
          </Button>
        </div>
      }
    >
      <div className="wizard__progress" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of 3`}>
        {STEPS.map((s, i) => (
          <span key={s.title} className="wizard__seg">
            <motion.span
              className="wizard__seg-fill"
              initial={false}
              animate={{ scaleX: i <= step ? 1 : 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
          </span>
        ))}
      </div>
      <p className="wizard__count num">Step {step + 1} of 3</p>

      <form id="new-circle" onSubmit={submit} noValidate>
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={step}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <h1 className="screen-title">{STEPS[step].title}</h1>
            <p className="muted-night screen-lede">{STEPS[step].lede}</p>

            {step === 0 && (
              <Card>
                <Field label="Circle name" htmlFor="name" error={errors.name} hint="Like “C-Block Batch ’24” or “Office, Pune team”.">
                  <TextInput id="name" value={form.name} onChange={set('name')} aria-invalid={!!errors.name} autoFocus />
                </Field>
                <div className="row-2">
                  <Field label="Your name" htmlFor="myName" error={errors.myName}>
                    <TextInput id="myName" autoComplete="name" value={form.myName} onChange={set('myName')} aria-invalid={!!errors.myName} />
                  </Field>
                  <Field label="Your city" htmlFor="myCity" error={errors.myCity}>
                    <TextInput id="myCity" autoComplete="address-level2" value={form.myCity} onChange={set('myCity')} aria-invalid={!!errors.myCity} />
                  </Field>
                </div>
              </Card>
            )}

            {step === 1 && (
              <Card>
                <p className="field__label">Quick pick</p>
                <div className="picks">
                  {BUDGETS.map(([lo, hi], i) => {
                    const on = min === lo && max === hi;
                    return (
                      <button
                        key={lo}
                        type="button"
                        className={`pick${on ? ' is-on' : ''}`}
                        aria-pressed={on}
                        onClick={() => setForm({ ...form, budgetMin: String(lo), budgetMax: String(hi) })}
                      >
                        <Gift size={30} wrap={i * 2} />
                        <span className="num">{budget(lo, hi, form.currency)}</span>
                      </button>
                    );
                  })}
                </div>
                <fieldset className="fieldset">
                  <legend className="field__label">Or set your own</legend>
                  <div className="budget-row">
                    <Select aria-label="Currency" value={form.currency} onChange={set('currency')}>
                      {CURRENCIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Select>
                    <TextInput aria-label="Lowest amount" inputMode="numeric" className="num" value={form.budgetMin} onChange={set('budgetMin')} />
                    <span aria-hidden className="budget-row__to">
                      to
                    </span>
                    <TextInput aria-label="Highest amount" inputMode="numeric" className="num" value={form.budgetMax} onChange={set('budgetMax')} />
                  </div>
                  {errors.budget && (
                    <p className="field__error" role="alert">
                      {errors.budget}
                    </p>
                  )}
                </fieldset>
              </Card>
            )}

            {step === 2 && (
              <>
                <Card>
                  {festiveDates().length > 0 && (
                    <>
                      <p className="field__label">Quick pick</p>
                      <div className="picks picks--dates">
                        {festiveDates().map((d) => (
                          <button
                            key={d.iso}
                            type="button"
                            className={`pick${form.revealDate === d.iso ? ' is-on' : ''}`}
                            aria-pressed={form.revealDate === d.iso}
                            onClick={() => setForm({ ...form, revealDate: d.iso })}
                          >
                            <span className="pick__day num">{Number(d.iso.slice(8))}</span>
                            <span>{d.label}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  <Field label="Reveal night" htmlFor="reveal" error={errors.revealDate} hint={shipHint(form.revealDate)}>
                    <TextInput id="reveal" type="date" min={todayIso()} value={form.revealDate} onChange={set('revealDate')} aria-invalid={!!errors.revealDate} />
                  </Field>
                  <Switch
                    id="noSwaps"
                    checked={form.noSwaps}
                    onChange={(v) => setForm({ ...form, noSwaps: v })}
                    label="No swaps"
                    hint="Two people never end up buying for each other. Needs at least 3 people."
                  />
                </Card>

                <p className="list-title">Your circle will look like this</p>
                <motion.div
                  className="paper postcard wizard__preview"
                  initial={{ opacity: 0, y: 16, rotate: -2 }}
                  animate={{ opacity: 1, y: 0, rotate: -1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.15 }}
                >
                  <Postmark className="postcard__mark" top={form.myCity || 'Circle'} bottom={form.revealDate ? postmarkDate(form.revealDate) : ''} size={70} />
                  <div className="postcard__body">
                    <h2 className="postcard__name">{form.name || 'Your circle'}</h2>
                    <p className="postcard__meta num">
                      {budget(min, max, form.currency)}
                      {form.revealDate ? ` · Reveal ${shortDate(form.revealDate)}` : ''}
                    </p>
                    <div className="postcard__stamps">
                      <Stamp id={meId ?? 'me'} name={form.myName || 'You'} size={26} tilt={-4} />
                      <span className="postcard__count">You, then everyone you invite</span>
                    </div>
                  </div>
                </motion.div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </form>
    </Page>
  );
}
