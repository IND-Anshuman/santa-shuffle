import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { LIVE, activeMembers, isRevealOpen, signOut, useStore } from "../lib/store";
import { budget, firstName, postmarkDate, shortDate } from "../lib/format";
import { Page } from "../components/Page";
import { ButtonLink } from "../components/ui";
import { StatusChip } from "../components/bits";
import { Postmark, Stamp, WaxSeal } from "../components/postal";
import { ChristmasCountdown, SantaHat, SkyScene } from "../components/christmas";
import { JourneyBar, journeyFor } from "../components/Journey";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening";
}

export default function Home() {
  const meId = useStore((s) => s.meId)!;
  const all = useStore((s) => s.circles);
  const users = useStore((s) => s.users);
  const opened = useStore((s) => s.opened);
  const listed = useStore((s) => s.listed);
  const circles = all.filter((c) =>
    c.members.some((m) => m.id === meId && !m.leftAt),
  );
  const myName =
    circles.flatMap((c) => c.members).find((m) => m.id === meId)?.name ??
    users.find((u) => u.id === meId)?.email.split("@")[0] ??
    "there";

  return (
    <Page
      wide
      action={
        <ButtonLink
          to="/new"
          variant="primary"
          block
          icon={<Plus size={18} aria-hidden />}
        >
          Start a circle
        </ButtonLink>
      }
    >
      <SkyScene height={250} className="sky--bleed home-sky">
        <h1>
          {greeting()}, {firstName(myName)}
        </h1>
        <p className="home-sky__line">
          {circles.length
            ? `You’re in ${circles.length} ${circles.length === 1 ? "circle" : "circles"}.`
            : "Start a circle, share one link, and let everyone draw in secret."}
        </p>
        <ChristmasCountdown />
      </SkyScene>

      {circles.length === 0 && !listed ? (
        <div className="empty empty--night" role="status">
          <WaxSeal size={72} />
          <p className="muted-night">Fetching your circles…</p>
        </div>
      ) : circles.length === 0 ? (
        <div className="empty empty--night">
          <WaxSeal size={84} />
          <h2>No circles yet</h2>
          <p className="muted-night">
            A circle is one Secret Santa group. You set a budget and a reveal
            date, then share the invite on WhatsApp.
          </p>
        </div>
      ) : (
        <ul className="circle-list">
          {circles.map((c) => {
            const members = activeMembers(c);
            const organizer = c.members.find((m) => m.id === c.organizerId);
            const status = isRevealOpen(c) ? "reveal" : c.status;
            return (
              <li key={c.id}>
                <Link to={`/c/${c.id}`} className="paper postcard">
                  <Postmark
                    className="postcard__mark"
                    top={organizer?.city ?? "Circle"}
                    bottom={postmarkDate(c.revealDate)}
                    size={70}
                  />
                  <div className="postcard__body">
                    <StatusChip status={status} />
                    <h2 className="postcard__name">{c.name}</h2>
                    <p className="postcard__meta num">
                      {budget(c.budgetMin, c.budgetMax, c.currency)} · Reveal{" "}
                      {shortDate(c.revealDate)}
                    </p>
                    <div
                      className="postcard__stamps"
                      aria-label={`${members.length} members`}
                    >
                      {members.slice(0, 5).map((m, i) => (
                        <span key={m.id} style={{ zIndex: 10 - i }}>
                          <Stamp
                            id={m.id}
                            name={m.name}
                            size={26}
                            tilt={(i % 2 ? 1 : -1) * 4}
                          />
                        </span>
                      ))}
                      <span className="postcard__count num">
                        {members.length}{" "}
                        {members.length === 1 ? "person" : "people"}
                        {c.organizerId === meId ? " · you organize" : ""}
                      </span>
                    </div>
                    <JourneyBar state={journeyFor(c, meId, !!opened[`${c.id}:${meId}`])} />
                  </div>
                </Link>
              </li>
            );
          })}
          <li className="circle-new">
            <Link to="/new" className="paper postcard postcard--new">
              <SantaHat size={72} />
              <h2>Start a new circle</h2>
              <p>Set a budget and a reveal night, then share one link.</p>
            </Link>
          </li>
        </ul>
      )}
      {LIVE && (
        <p className="home-signout">
          <button className="link link--night" onClick={() => signOut()}>
            Sign out
          </button>
        </p>
      )}
    </Page>
  );
}
