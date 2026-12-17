import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Check, ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { LIVE, saveWishlist, setVetoes, useStore, wishlistKey } from '../lib/store';
import { uid } from '../lib/rng';
import type { WishItem } from '../lib/types';
import { cleanLink, linkHost } from '../lib/format';
import { Page } from '../components/Page';
import { Button, Card, Field, SecretNote, TextInput } from '../components/ui';
import { Stamp } from '../components/postal';
import { useToast } from '../components/Toast';
import { useAttempt } from '../lib/useAttempt';
import { NotInCircle, useCircle } from './useCircle';

function MeForm() {
  const { circle, me, meId, loading } = useCircle();
  const saving = useAttempt();
  const navigate = useNavigate();
  const toast = useToast();
  const saved = useStore((s) => (circle ? s.wishlists[wishlistKey(circle.id, meId)] : undefined));
  const savedVetoes = useStore((s) => (circle ? s.vetoes[wishlistKey(circle.id, meId)] : undefined));

  const [items, setItems] = useState<WishItem[]>(saved?.items ?? []);
  const [neverBuy, setNeverBuy] = useState<string[]>(saved?.neverBuy ?? []);
  const [vetoes, setV] = useState<string[]>(savedVetoes ?? []);
  const [draft, setDraft] = useState({ title: '', link: '', note: '' });
  const [nb, setNb] = useState('');
  const [titleError, setTitleError] = useState('');
  const [linkError, setLinkError] = useState('');

  if (!circle || !me) return <NotInCircle loading={loading} />;
  const locked = circle.status !== 'open' && circle.status !== 'failed';
  const others = circle.members.filter((m) => m.id !== meId && !m.leftAt);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setTitleError('Write what you’d like, even roughly.');
      return;
    }
    const link = cleanLink(draft.link);
    if (draft.link.trim() && !link) {
      setTitleError('');
      setLinkError('That doesn’t look like a web link. Paste the full address, or leave it empty.');
      return;
    }
    setItems([...items, { id: uid('w'), title: draft.title.trim(), link: link ?? undefined, note: draft.note.trim() || undefined }]);
    setDraft({ title: '', link: '', note: '' });
    setTitleError('');
    setLinkError('');
  };

  const addNever = (e: React.FormEvent) => {
    e.preventDefault();
    if (nb.trim()) setNeverBuy([...neverBuy, nb.trim()]);
    setNb('');
  };

  const toggleVeto = (id: string) => {
    if (vetoes.includes(id)) setV(vetoes.filter((v) => v !== id));
    else if (vetoes.length < 2) setV([...vetoes, id]);
  };

  const save = () => {
    void saving.run(async () => {
      await saveWishlist(circle.id, { items, neverBuy });
      if (!locked) await setVetoes(circle.id, vetoes);
      toast('Saved. Sealed from everyone else.');
      navigate(`/c/${circle.id}`);
    });
  };

  return (
    <Page
      back={`/c/${circle.id}`}
      title={circle.name}
      action={
        <Button variant="primary" block loading={saving.busy} onClick={save} icon={<Check size={18} aria-hidden />}>
          Save
        </Button>
      }
    >
      <h1 className="screen-title">Your wishlist</h1>
      <p className="muted-night screen-lede">Give your Santa a few ideas inside the budget. Rough is fine.</p>

      <Card>
        <SecretNote>Only the person who draws you can read this.</SecretNote>

        {items.length === 0 ? (
          <p className="muted wish-empty">No ideas yet. Two or three help your Santa a lot.</p>
        ) : (
          <ul className="wish-list">
            {items.map((it) => (
              <li key={it.id} className="wish">
                <div className="wish__text">
                  <p className="wish__title">{it.title}</p>
                  {it.note && <p className="wish__note">{it.note}</p>}
                  {it.link && (
                    <a className="wish__link" href={it.link} target="_blank" rel="noreferrer">
                      <ExternalLink size={13} aria-hidden /> {linkHost(it.link)}
                    </a>
                  )}
                </div>
                <button className="icon-btn icon-btn--ink" onClick={() => setItems(items.filter((x) => x.id !== it.id))} aria-label={`Remove ${it.title}`}>
                  <Trash2 size={18} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form className="wish-add" onSubmit={addItem} noValidate>
          <Field label="Add an idea" htmlFor="wt" error={titleError}>
            <TextInput id="wt" placeholder="A plant that is hard to kill" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </Field>
          <div className="row-2">
            <Field label="Link (optional)" htmlFor="wl" error={linkError}>
              <TextInput
                id="wl"
                inputMode="url"
                placeholder="amazon.in/…"
                value={draft.link}
                aria-invalid={!!linkError}
                onChange={(e) => {
                  setDraft({ ...draft, link: e.target.value });
                  if (linkError) setLinkError('');
                }}
              />
            </Field>
            <Field label="Note (optional)" htmlFor="wn">
              <TextInput id="wn" placeholder="Size, colour…" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            </Field>
          </div>
          <Button type="submit" variant="ghost" icon={<Plus size={18} aria-hidden />}>
            Add to list
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="card__title">Please don’t buy</h2>
        <p className="muted card__lede">Allergies, things you already own, anything that would miss.</p>
        {neverBuy.length > 0 && (
          <ul className="tags">
            {neverBuy.map((n) => (
              <li key={n} className="tag">
                <Ban size={13} aria-hidden /> {n}
                <button onClick={() => setNeverBuy(neverBuy.filter((x) => x !== n))} aria-label={`Remove ${n}`}>
                  <X size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form className="inline-add" onSubmit={addNever}>
          <TextInput aria-label="Something not to buy" placeholder="Chocolates (allergy)" value={nb} onChange={(e) => setNb(e.target.value)} />
          <Button type="submit" variant="ghost">
            Add
          </Button>
        </form>
      </Card>

      <section className="paper card card--sealed">
        <h2 className="card__title">Private vetoes</h2>
        <p className="muted card__lede">
          Pick up to two people you’d rather not draw, or be drawn by. Use it for real reasons, it can make the draw harder.
        </p>
        <SecretNote>Nobody sees this. Not the organizer, not the person you pick.</SecretNote>
        {locked ? (
          <p className="muted">Vetoes are locked now that names are drawn.</p>
        ) : (
          <>
            <ul className="veto-grid" aria-label="Choose up to two people">
              {others.map((m) => {
                const on = vetoes.includes(m.id);
                const full = !on && vetoes.length >= 2;
                return (
                  <li key={m.id}>
                    <button
                      className={`veto${on ? ' is-on' : ''}`}
                      aria-pressed={on}
                      disabled={full}
                      onClick={() => toggleVeto(m.id)}
                    >
                      <Stamp id={m.id} name={m.name} size={30} />
                      <span className="veto__name">{m.name}</span>
                      <span className="veto__mark" aria-hidden>
                        {on ? <Ban size={16} /> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="field__hint num">{vetoes.length} of 2 used</p>
          </>
        )}
      </section>
    </Page>
  );
}

/** Live: wait for the saved wishlist and vetoes before showing the form, or saving would overwrite them with blanks. */
export default function Me() {
  const { circle, loading } = useCircle();
  const loaded = useStore((s) => !LIVE || (circle ? !!s.mineLoaded[circle.id] : false));
  if (!circle) return <NotInCircle loading={loading} />;
  if (!loaded) return <NotInCircle loading />;
  return <MeForm />;
}
