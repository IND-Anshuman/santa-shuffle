import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  LIVE,
  activeMembers,
  isRevealOpen,
  revealCircle,
  useStore,
  type RevealData,
} from "../lib/store";
import { firstName, longDate, shortHash } from "../lib/format";
import { Page } from "../components/Page";
import { Card } from "../components/ui";
import { Ring, type RingLink } from "../components/Ring";
import { Stamp, WaxSeal } from "../components/postal";
import { GiftBurst } from "../components/christmas";
import { DancingSanta } from "../components/santas";
import { GiftProgress, ReceivedSwitch, ShipmentLog } from "../components/Shipping";
import { useReducedMotion } from "motion/react";
import { NotInCircle, useCircle } from "./useCircle";

export default function Reveal() {
  const { circle, me, meId, loading } = useCircle();
  const reduce = useReducedMotion();
  const open = useStore((s) => (circle ? isRevealOpen(circle, s) : false));
  const tampered = useStore((s) => (circle ? !!s.tampered[circle.id] : false));
  const receipts = useStore((s) =>
    circle ? s.receipts[circle.id] : undefined,
  );
  const circleId = circle?.id;
  // The live circle object is replaced on every background refresh, and the live
  // reveal writes the receipts itself; neither should restart the checks.
  const receiptCount = LIVE ? 0 : (receipts?.length ?? 0);
  const [data, setData] = useState<RevealData | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(0); // links revealed so far
  const [checksShown, setChecksShown] = useState(0);

  useEffect(() => {
    if (!circleId || !open) return;
    let alive = true;
    setData(null);
    setFailed(false);
    setShown(0);
    setChecksShown(0);
    revealCircle(circleId)
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [circleId, open, tampered, receiptCount]);

  useEffect(() => {
    if (!data) return;
    const total = data.pairings.length;
    if (reduce) {
      setShown(total);
      setChecksShown(data.result.checks.length);
      return;
    }
    if (shown < total) {
      const t = window.setTimeout(
        () => setShown((n) => n + 1),
        shown === 0 ? 600 : 380,
      );
      return () => window.clearTimeout(t);
    }
    if (checksShown < data.result.checks.length) {
      const t = window.setTimeout(() => setChecksShown((n) => n + 1), 260);
      return () => window.clearTimeout(t);
    }
  }, [data, shown, checksShown, reduce]);

  if (!circle || !me) return <NotInCircle loading={loading} />;

  if (!open) {
    return (
      <Page back={`/c/${circle.id}`} title={circle.name}>
        <div className="empty empty--night">
          <WaxSeal size={96} />
          <h1>Still sealed</h1>
          <p className="muted-night">
            Reveal night is {longDate(circle.revealDate)}. Until then, nobody in
            this circle can see the pairings.
          </p>
        </div>
      </Page>
    );
  }

  const members = activeMembers(circle);
  const byId = new Map(circle.members.map((m) => [m.id, m]));
  const done =
    !!data &&
    shown >= data.pairings.length &&
    checksShown >= data.result.checks.length;
  const ok = !!data?.result.ok;

  const links: RingLink[] =
    data?.pairings.map((p, i) => ({
      from: p.giverId,
      to: p.recipientId,
      state:
        i < shown ? (data.result.linkOk[p.giverId] ? "ok" : "bad") : "pending",
    })) ?? [];
  const stampStates = Object.fromEntries(
    (data?.pairings ?? [])
      .slice(0, shown)
      .map(
        (p) =>
          [p.giverId, data!.result.linkOk[p.giverId] ? "ok" : "bad"] as const,
      ),
  );
  const myGiver = data?.pairings.find((p) => p.recipientId === meId);
  const latest = receipts?.[receipts.length - 1];

  return (
    <Page back={`/c/${circle.id}`} title={circle.name} wide>
      <div className="circle-head">
        <h1>Reveal night</h1>
        <p className="muted-night">
          Every phone in the circle runs these checks on its own.
        </p>
      </div>
      {failed && (
        <p className="checks__warn" role="alert">
          Couldn’t load the reveal. Check your connection and reopen this page.
        </p>
      )}

      <div className="split split--reveal">
        <div className="split__a">
          <div className="draw-stage">
            {done && ok && (
              <div className="burst-anchor">
                <GiftBurst count={20} />
              </div>
            )}
            <Ring
              people={members}
              mode="reveal"
              links={links}
              states={stampStates}
              label={`Ring of ${members.length} people with gift links being verified`}
              center={
                <div
                  className={`ring-center verdict${done ? (ok ? " verdict--ok" : " verdict--bad") : ""}`}
                  aria-live="polite"
                >
                  {!done ? (
                    <>
                      <CircleDashed size={30} className="spin" aria-hidden />
                      <p className="ring-center__cap num">
                        Checking{" "}
                        {Math.min(
                          shown + 1,
                          data?.pairings.length ?? members.length,
                        )}{" "}
                        of {data?.pairings.length ?? members.length}
                      </p>
                    </>
                  ) : ok ? (
                    <>
                      <ShieldCheck size={40} aria-hidden />
                      <p className="verdict__word">Verified</p>
                    </>
                  ) : (
                    <>
                      <ShieldAlert size={40} aria-hidden />
                      <p className="verdict__word">Changed</p>
                    </>
                  )}
                </div>
              }
            />
          </div>

          {done && ok && (
            <div className="dancers dancers--pair" aria-hidden>
              <DancingSanta excited size={124} />
              <DancingSanta excited flip size={124} delay={260} />
            </div>
          )}
          {done && myGiver && data?.result.linkOk[myGiver.giverId] && (
            <div className="paper card your-santa">
              <Stamp
                id={myGiver.giverId}
                name={byId.get(myGiver.giverId)?.name ?? ""}
                city={byId.get(myGiver.giverId)?.city}
                size={54}
                tilt={-3}
              />
              <p className="your-santa__name">
                <span className="lead">Your Santa was</span>
                {byId.get(myGiver.giverId)?.name}
              </p>
            </div>
          )}
          {done && myGiver && !data?.result.linkOk[myGiver.giverId] && (
            <div className="paper card your-santa your-santa--bad">
              <ShieldAlert size={28} aria-hidden />
              <p className="your-santa__name">
                <span className="lead">Your Santa can’t be confirmed</span>
                This pairing doesn’t match the sealed receipt.
              </p>
            </div>
          )}
        </div>
        <div className="split__b">
          <Card>
            <h2 className="card__title">The checks</h2>
            <ul className="checks">
              {(data?.result.checks ?? []).map((c, i) => {
                const state = i < checksShown ? (c.ok ? "ok" : "bad") : "wait";
                return (
                  <li key={c.id} className={`check check--${state}`}>
                    {state === "ok" ? (
                      <CheckCircle2 size={20} aria-hidden />
                    ) : state === "bad" ? (
                      <XCircle size={20} aria-hidden />
                    ) : (
                      <CircleDashed size={20} aria-hidden />
                    )}
                    <span>
                      <span className="check__label">{c.label}</span>
                      <span className="check__detail">
                        {state === "wait" ? "Waiting…" : c.detail}
                      </span>
                    </span>
                    <span className="visually-hidden">
                      {state === "ok"
                        ? "passed"
                        : state === "bad"
                          ? "failed"
                          : "pending"}
                    </span>
                  </li>
                );
              })}
            </ul>
            {done && !ok && (
              <p className="checks__warn">
                Some pairings don’t match what was sealed at draw time. Someone
                changed the draw after it happened.
              </p>
            )}
          </Card>

          {done && ok && <ReceivedSwitch circle={circle} me={me} />}
          {done && ok && circle.organizerId === meId && <GiftProgress circle={circle} />}
          {done && ok && <ShipmentLog circle={circle} meId={meId} />}

          {done && data && (
            <Card>
              <h2 className="card__title">Who gave to whom</h2>
              <ul className="pairs">
                {data.pairings.map((p) => {
                  const g = byId.get(p.giverId);
                  const r = byId.get(p.recipientId);
                  const good = data.result.linkOk[p.giverId];
                  return (
                    <li
                      key={p.giverId}
                      className={`pair${p.giverId === meId || p.recipientId === meId ? " pair--me" : ""}`}
                    >
                      <span className="pair__names">
                        {firstName(g?.name ?? "")}{" "}
                        <ArrowRight size={14} aria-hidden />
                        <span className="visually-hidden">gave to</span>{" "}
                        {firstName(r?.name ?? "")}
                      </span>
                      {good ? (
                        <span className="pair__ok">
                          <CheckCircle2 size={16} aria-hidden /> matches
                        </span>
                      ) : (
                        <span className="pair__bad">
                          <XCircle size={16} aria-hidden /> changed
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {latest && (
            <Card className="receipt">
              <h2 className="card__title">
                <Lock size={16} aria-hidden /> Draw receipt
              </h2>
              <dl className="receipt__rows">
                <div>
                  <dt>Fingerprint</dt>
                  <dd className="mono">{shortHash(latest.root)}</dd>
                </div>
                <div>
                  <dt>Versions</dt>
                  <dd className="num">
                    {receipts!.length === 1
                      ? "Original draw only"
                      : `Original + ${receipts!.length - 1} repair${receipts!.length > 2 ? "s" : ""} (${receipts!.slice(1).reduce((n, r) => n + r.changedCount, 0)} pairings changed)`}
                  </dd>
                </div>
              </dl>
              <p className="field__hint">
                The receipt proves nothing changed after the draw. It can’t
                prove the draw itself was random.
              </p>
            </Card>
          )}
        </div>
      </div>
    </Page>
  );
}
