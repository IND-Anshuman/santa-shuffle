import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronRight,
  Gift,
  Link2,
  ListChecks,
  MessageCircle,
  Moon,
  PenLine,
  RefreshCw,
  Sparkles,
  UserMinus,
} from "lucide-react";
import {
  LIVE,
  activeMembers,
  canUndoLeave,
  cancelLeave,
  isLeaving,
  isRevealOpen,
  myRecipient,
  openEnvelope,
  startDraw,
  useStore,
  wishlistKey,
} from "../lib/store";
import { budget, firstName, longDate, shortDate } from "../lib/format";
import type { Circle, Member } from "../lib/types";
import { Page } from "../components/Page";
import { Banner, Button, ButtonLink, SecretNote } from "../components/ui";
import { DrawSteps, StatusChip } from "../components/bits";
import { Ring } from "../components/Ring";
import { Envelope } from "../components/Envelope";
import { Stamp, WaxSeal } from "../components/postal";
import { GiftPile, SleighFlyby } from "../components/christmas";
import { DancingSanta } from "../components/santas";
import { Journey, journeyFor } from "../components/Journey";
import { GiftProgress, ReceivedSwitch } from "../components/Shipping";
import { Sheet } from "../components/Sheet";
import { useAttempt } from "../lib/useAttempt";
import { NotInCircle, useCircle } from "./useCircle";

export default function CircleHome() {
  const ctx = useCircle();
  const { circle, me } = ctx;
  if (!circle || !me) return <NotInCircle loading={ctx.loading} />;
  switch (circle.status) {
    case "open":
      return <Lobby circle={circle} me={me} isOrganizer={ctx.isOrganizer} />;
    case "drawing":
      return <Drawing circle={circle} />;
    case "failed":
      return <Failed circle={circle} me={me} isOrganizer={ctx.isOrganizer} />;
    case "drawn":
      return <Drawn circle={circle} me={me} isOrganizer={ctx.isOrganizer} />;
  }
}

function CircleHead({ circle }: { circle: Circle }) {
  const status = isRevealOpen(circle) ? "reveal" : circle.status;
  const meId = useStore((s) => s.meId)!;
  const opened = useStore((s) => !!s.opened[wishlistKey(circle.id, meId)]);
  const leaving = useStore((s) => isLeaving(s, circle.id, meId));
  return (
    <div className="circle-head">
      <StatusChip status={status} />
      <h1>{circle.name}</h1>
      <p className="muted-night num">
        {budget(circle.budgetMin, circle.budgetMax, circle.currency)} · Reveal{" "}
        {longDate(circle.revealDate)}
      </p>
      <Journey state={journeyFor(circle, meId, opened, leaving)} />
    </div>
  );
}

function MemberRow({
  m,
  circle,
  meId,
}: {
  m: Member;
  circle: Circle;
  meId: string;
}) {
  return (
    <li className="member">
      <Stamp id={m.id} name={m.name} size={30} />
      <span className="member__name">
        {m.name}
        {m.id === meId && <span className="member__you"> (you)</span>}
      </span>
      <span className="member__city">{m.city}</span>
      {m.id === circle.organizerId && (
        <span className="member__badge">Organizer</span>
      )}
    </li>
  );
}

function Lobby({
  circle,
  me,
  isOrganizer,
}: {
  circle: Circle;
  me: Member;
  isOrganizer: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const draw = useAttempt();
  const members = activeMembers(circle);
  const wish = useStore((s) => s.wishlists[wishlistKey(circle.id, me.id)]);
  const vetoes = useStore((s) => s.vetoes[wishlistKey(circle.id, me.id)]);
  const enough = members.length >= 3;
  const ideas = wish?.items.length ?? 0;

  return (
    <Page
      wide
      back="/"
      action={
        isOrganizer ? (
          <Button
            variant="primary"
            block
            disabled={!enough}
            onClick={() => setConfirm(true)}
            icon={<Sparkles size={18} aria-hidden />}
          >
            {enough
              ? `Draw names for ${members.length}`
              : `Need ${3 - members.length} more to draw`}
          </Button>
        ) : (
          <ButtonLink
            to={`/c/${circle.id}/me`}
            variant="primary"
            block
            icon={<PenLine size={18} aria-hidden />}
          >
            {ideas ? "Edit my wishlist" : "Add my wishlist"}
          </ButtonLink>
        )
      }
    >
      <CircleHead circle={circle} />

      <div className="split">
        <div className="split__a">
          <Ring
            people={members}
            ghosts={Math.max(0, Math.min(3, 8 - members.length))}
            mode="lobby"
            states={{ [me.id]: "me" }}
            label={`${members.length} people have joined: ${members.map((m) => m.name).join(", ")}`}
            center={
              <div className="ring-center">
                <WaxSeal size={60} />
                <p className="ring-center__num num">{members.length}</p>
                <p className="ring-center__cap">
                  {members.length === 1 ? "person in" : "people in"}
                </p>
              </div>
            }
          />
          <GiftPile
            ids={members.map((m) => m.id)}
            ghosts={Math.max(0, Math.min(3, 8 - members.length))}
          />
        </div>
        <div className="split__b">
          <div className="tiles paper">
            <Link to={`/c/${circle.id}/me`} className="paper tile">
              <Gift size={20} aria-hidden className="tile__icon" />
              <span className="tile__body">
                <span className="tile__title">Your wishlist</span>
                <span className="tile__meta num">
                  {ideas
                    ? `${ideas} ${ideas === 1 ? "idea" : "ideas"}`
                    : "Not started"}
                  {vetoes?.length
                    ? ` · ${vetoes.length} private veto${vetoes.length > 1 ? "es" : ""}`
                    : ""}
                </span>
              </span>
              <ChevronRight size={18} aria-hidden />
            </Link>
            {isOrganizer && (
              <>
                <Link to={`/c/${circle.id}/invite`} className="paper tile">
                  <Link2 size={20} aria-hidden className="tile__icon" />
                  <span className="tile__body">
                    <span className="tile__title">Invite friends</span>
                    <span className="tile__meta">WhatsApp link or QR code</span>
                  </span>
                  <ChevronRight size={18} aria-hidden />
                </Link>
                <Link to={`/c/${circle.id}/rules`} className="paper tile">
                  <ListChecks size={20} aria-hidden className="tile__icon" />
                  <span className="tile__body">
                    <span className="tile__title">Pair rules</span>
                    <span className="tile__meta num">
                      {circle.rules.length
                        ? `${circle.rules.length} set`
                        : "Couples, housemates"}{" "}
                      · {circle.noSwaps ? "no swaps" : "swaps allowed"}
                    </span>
                  </span>
                  <ChevronRight size={18} aria-hidden />
                </Link>
              </>
            )}
          </div>

          {!isOrganizer && (
            <p className="muted-night lobby-wait">
              <Moon size={16} aria-hidden /> Waiting for{" "}
              {firstName(
                circle.members.find((m) => m.id === circle.organizerId)?.name ??
                  "the organizer",
              )}{" "}
              to draw names.
            </p>
          )}

          <h2 className="list-title">Who’s in</h2>
          <ul className="members">
            {members.map((m) => (
              <MemberRow key={m.id} m={m} circle={circle} meId={me.id} />
            ))}
          </ul>
        </div>
      </div>

      <Sheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Draw names now?"
      >
        <p className="sheet__text">
          Everyone gets a sealed envelope that only their own phone can open.
          You won’t see the pairings either.
        </p>
        <ul className="sheet__list">
          <li>The invite link stops working.</li>
          <li>Private vetoes lock.</li>
          <li>{members.length} envelopes get sealed.</li>
        </ul>
        <Button
          variant="primary"
          block
          onClick={() => {
            setConfirm(false);
            void draw.run(() => startDraw(circle.id));
          }}
        >
          Draw and seal
        </Button>
      </Sheet>
    </Page>
  );
}

function Drawing({ circle }: { circle: Circle }) {
  const step = useStore((s) => s.drawStep[circle.id] ?? 0);
  const members = activeMembers(circle);
  return (
    <Page back="/" wide>
      <CircleHead circle={circle} />
      <div className="draw-stage">
        <SleighFlyby />
        <Ring
          people={members}
          mode="draw"
          label="Drawing names"
          center={
            <div className="ring-center">
              <div className="ring-center__pulse">
                <WaxSeal size={68} />
              </div>
            </div>
          }
        />
      </div>
      <div className="dancers" aria-hidden>
        <DancingSanta size={104} />
      </div>
      <div className="drawing">
        <DrawSteps step={step} />
        <p className="muted-night drawing__note" aria-live="polite">
          Sealing {members.length} envelopes. Nobody in this circle, the
          organizer included, sees the pairings.
        </p>
      </div>
    </Page>
  );
}

function Failed({
  circle,
  me,
  isOrganizer,
}: {
  circle: Circle;
  me: Member;
  isOrganizer: boolean;
}) {
  const vetoes = useStore((s) => s.vetoes[wishlistKey(circle.id, me.id)]);
  const trouble = useStore((s) => s.trouble[circle.id]);
  const draw = useAttempt();
  const members = activeMembers(circle);
  return (
    <Page
      back="/"
      action={
        isOrganizer ? (
          <Button
            variant="primary"
            block
            loading={draw.busy}
            onClick={() => void draw.run(() => startDraw(circle.id))}
            icon={<RefreshCw size={18} aria-hidden />}
          >
            Try the draw again
          </Button>
        ) : undefined
      }
    >
      <CircleHead circle={circle} />
      <Banner tone="warn" title="No valid draw with these rules">
        {members.length < 3
          ? "A draw needs at least 3 people."
          : LIVE && isOrganizer && trouble
            ? trouble
            : "The pair rules and private choices leave someone with nobody they can buy for. Remove a pair rule, or ask people to loosen their private choices."}
      </Banner>
      {vetoes?.length ? (
        <Banner
          tone="secret"
          title="Only you can see this"
          action={
            <ButtonLink to={`/c/${circle.id}/me`} variant="ghost">
              Review my vetoes
            </ButtonLink>
          }
        >
          Your private vetoes may be part of the knot. Dropping one would help.
        </Banner>
      ) : null}
      {isOrganizer && (
        <ButtonLink
          to={`/c/${circle.id}/rules`}
          variant="ghost"
          block
          icon={<ListChecks size={18} aria-hidden />}
        >
          Edit pair rules ({circle.rules.length})
        </ButtonLink>
      )}
    </Page>
  );
}

function Drawn({
  circle,
  me,
  isOrganizer,
}: {
  circle: Circle;
  me: Member;
  isOrganizer: boolean;
}) {
  const navigate = useNavigate();
  const opened = useStore((s) => !!s.opened[wishlistKey(circle.id, me.id)]);
  const recipient = useStore((s) => myRecipient(s, circle.id));
  const pending = useStore((s) => s.pending[circle.id]);
  const notices = useStore((s) => s.notices);
  const revealOpen = useStore((s) => isRevealOpen(circle, s));
  const changed =
    !opened &&
    notices.some(
      (n) =>
        n.userId === me.id &&
        n.circleId === circle.id &&
        n.kind === "recipient-changed",
    );
  const dropper =
    pending && circle.members.find((m) => m.id === pending.userId);
  const iAmLeaving = useStore((s) => isLeaving(s, circle.id, me.id));
  const opening = useAttempt();

  const groupMsg = `Names are drawn for “${circle.name}”! Open Santa Shuffle to break your seal. Budget ${budget(circle.budgetMin, circle.budgetMax, circle.currency)}, reveal ${longDate(circle.revealDate)}.`;

  return (
    <Page
      wide
      back="/"
      action={
        revealOpen ? (
          <ButtonLink
            to={`/c/${circle.id}/reveal`}
            variant="primary"
            block
            icon={<Sparkles size={18} aria-hidden />}
          >
            Start reveal night
          </ButtonLink>
        ) : opened && recipient && !iAmLeaving ? (
          <ButtonLink
            to={`/c/${circle.id}/santa`}
            variant="primary"
            block
            icon={<ArrowRight size={18} aria-hidden />}
          >
            See what {firstName(recipient.name)} wants
          </ButtonLink>
        ) : undefined
      }
    >
      <CircleHead circle={circle} />

      {isOrganizer && dropper && !iAmLeaving && (
        <Banner
          tone="warn"
          title={`${firstName(dropper.name)} can’t make it`}
          action={
            <ButtonLink to={`/c/${circle.id}/heal`} variant="primary">
              Repair the draw
            </ButtonLink>
          }
        >
          Choose how to fill the gap. You’ll see how private each option is
          before anything changes.
        </Banner>
      )}

      {iAmLeaving ? (
        <Banner
          tone="info"
          title="You’ve told the organizer you can’t make it"
          action={
            canUndoLeave ? (
              <Button variant="secondary" onClick={() => cancelLeave(circle.id)}>
                I can make it after all
              </Button>
            ) : undefined
          }
        >
          Your Santa will get a new person once the organizer repairs the
          draw.{canUndoLeave && " Changed your mind? You can take it back until then."}
        </Banner>
      ) : changed ? (
        <Banner tone="secret" title="Your recipient has changed">
          Someone dropped out, so your envelope was resealed with a new name.
          Only you can open it.
        </Banner>
      ) : null}

      <div className="split">
        <div className="split__a">
          {!iAmLeaving && recipient && (
            <div
              className={`envelope-wrap${opened ? "" : " envelope-wrap--sealed"}`}
            >
              <Envelope
                opened={opened}
                onOpen={() => void opening.run(() => openEnvelope(circle.id))}
                to={me.name}
                letter={
                  <div className="letter">
                    <p className="letter__name">
                      <span className="lead">You’re Santa for</span>
                      {recipient.name}
                    </p>
                    <p className="letter__city">{recipient.city}</p>
                  </div>
                }
              />
              {!opened && (
                <>
                  <SecretNote>
                    {isOrganizer
                      ? "Only your phone can open this. Organizing doesn’t let you see anyone else’s."
                      : "Only your phone can open this. The organizer can’t."}
                  </SecretNote>
                  <button
                    className="link link--night envelope-alt"
                    onClick={() => void opening.run(() => openEnvelope(circle.id))}
                  >
                    Open without holding
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        <div className="split__b">
          <div className="tiles paper">
            {isOrganizer && (
              <a
                className="paper tile"
                href={`https://wa.me/?text=${encodeURIComponent(groupMsg)}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={20} aria-hidden className="tile__icon" />
                <span className="tile__body">
                  <span className="tile__title">Tell the group</span>
                  <span className="tile__meta">
                    WhatsApp message, no names in it
                  </span>
                </span>
                <ChevronRight size={18} aria-hidden />
              </a>
            )}
            <Link to={`/c/${circle.id}/me`} className="paper tile">
              <Gift size={20} aria-hidden className="tile__icon" />
              <span className="tile__body">
                <span className="tile__title">Your wishlist</span>
                <span className="tile__meta">Your Santa sees updates</span>
              </span>
              <ChevronRight size={18} aria-hidden />
            </Link>
            {!revealOpen && (
              <div className="paper tile tile--static">
                <Moon size={20} aria-hidden className="tile__icon" />
                <span className="tile__body">
                  <span className="tile__title">Reveal night</span>
                  <span className="tile__meta">
                    {shortDate(circle.revealDate)}: everyone finds out, and
                    every phone checks the draw
                  </span>
                </span>
              </div>
            )}
          </div>

          {!iAmLeaving && <ReceivedSwitch circle={circle} me={me} />}
          {isOrganizer && circle.status === "drawn" && <GiftProgress circle={circle} />}

          {!isOrganizer && !iAmLeaving && !revealOpen && (
            <button
              className="link link--night leave-link"
              onClick={() => navigate(`/c/${circle.id}/leave`)}
            >
              <UserMinus size={16} aria-hidden /> I can’t make it
            </button>
          )}
        </div>
      </div>
    </Page>
  );
}
