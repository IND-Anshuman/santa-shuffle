import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Link2Off, MailX, Users } from 'lucide-react';
import { LIVE, activeMembers, checkInvite, joinCircle, useStore, type JoinError } from '../lib/store';
import { budget, firstName, longDate, postmarkDate } from '../lib/format';
import { useAttempt } from '../lib/useAttempt';
import { Page } from '../components/Page';
import { Button, ButtonLink, Card, Field, TextInput } from '../components/ui';
import { Postmark, Stamp } from '../components/postal';
import { useToast } from '../components/Toast';

const errorCopy: Record<JoinError, { title: string; body: string }> = {
  'not-found': { title: 'We can’t find that circle', body: 'The link may be incomplete. Ask the organizer to share it again.' },
  'bad-link': { title: 'This link isn’t quite right', body: 'Part of it may be missing. Ask the organizer to share it again, then open it straight from WhatsApp.' },
  closed: { title: 'Names have already been drawn', body: 'This circle closed when the organizer drew names, so it can’t take new people.' },
  full: { title: 'This circle is full', body: 'Circles hold up to 40 people. Ask the organizer to start a second one.' },
};

export default function Join() {
  const { id = '' } = useParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const token = hash.replace(/^#/, '');
  const meId = useStore((s) => s.meId)!;
  const circle = useStore((s) => s.circles.find((c) => c.id === id));
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const attempt = useAttempt();

  if (circle?.members.some((m) => m.id === meId && !m.leftAt)) return <Navigate to={`/c/${id}`} replace />;

  const problem = checkInvite(id, token);
  // Live: the server only shares a circle's details with its members, so before
  // joining there is nothing to preview. The invite itself is checked on submit.
  const blind = LIVE && !circle && !problem;
  if (problem || (!circle && !blind)) {
    const e = errorCopy[problem ?? 'not-found'];
    return (
      <Page back="/">
        <div className="empty">
          {problem === 'closed' ? <Link2Off size={40} className="empty__icon" aria-hidden /> : <MailX size={40} className="empty__icon" aria-hidden />}
          <h1>{e.title}</h1>
          <p className="muted">{e.body}</p>
          <ButtonLink to="/" variant="primary">
            Go to my circles
          </ButtonLink>
        </div>
      </Page>
    );
  }

  const organizer = circle?.members.find((m) => m.id === circle.organizerId);
  const members = circle ? activeMembers(circle) : [];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!name.trim()) err.name = 'Add the name your friends know you by.';
    if (!city.trim()) err.city = 'Your Santa needs a city to plan shipping.';
    setErrors(err);
    if (Object.keys(err).length) return;
    void attempt.run(async () => {
      const fail = await joinCircle(id, token, name, city);
      if (fail) {
        setErrors({ name: errorCopy[fail].title });
        return;
      }
      toast('You’re in');
      navigate(`/c/${id}/me`, { replace: true });
    });
  };

  return (
    <Page
      title="Invitation"
      action={
        <Button variant="primary" block type="submit" form="join" loading={attempt.busy}>
          Join the circle
        </Button>
      }
    >
      {circle ? (
        <div className="paper postcard postcard--invite">
          <Postmark className="postcard__mark" top={organizer?.city ?? 'Circle'} bottom={postmarkDate(circle.revealDate)} size={72} />
          <div className="postcard__body">
            <p className="postcard__from">{organizer ? `${firstName(organizer.name)} invited you to` : 'You’re invited to'}</p>
            <h1 className="postcard__name postcard__name--big">{circle.name}</h1>
            <dl className="facts">
              <div>
                <dt>Budget</dt>
                <dd className="num">{budget(circle.budgetMin, circle.budgetMax, circle.currency)}</dd>
              </div>
              <div>
                <dt>Reveal</dt>
                <dd>{longDate(circle.revealDate)}</dd>
              </div>
            </dl>
            <div className="postcard__stamps">
              {members.slice(0, 6).map((m, i) => (
                <span key={m.id} style={{ zIndex: 10 - i }}>
                  <Stamp id={m.id} name={m.name} size={26} tilt={(i % 2 ? 1 : -1) * 4} />
                </span>
              ))}
              <span className="postcard__count num">
                <Users size={14} aria-hidden /> {members.length} already in
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="paper postcard postcard--invite">
          <div className="postcard__body">
            <p className="postcard__from">You’re invited to a</p>
            <h1 className="postcard__name postcard__name--big">Secret Santa circle</h1>
            <p className="muted">Add your name and city to join. You’ll see the budget and reveal date as soon as you’re in.</p>
          </div>
        </div>
      )}

      <form id="join" onSubmit={submit} noValidate>
        <Card>
          <Field label="Your name" htmlFor="jn" error={errors.name}>
            <TextInput id="jn" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
          </Field>
          <Field label="Your city" htmlFor="jc" error={errors.city} hint="Your Santa uses it to plan shipping.">
            <TextInput id="jc" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errors.city} />
          </Field>
        </Card>
      </form>
    </Page>
  );
}
