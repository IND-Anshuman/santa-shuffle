import { useNavigate, useParams } from 'react-router-dom';
import { RotateCcw, UserPlus } from 'lucide-react';
import { resetDemo, setForceReveal, setTampered, signIn, useStore, viewAs } from '../lib/store';
import { Sheet } from './Sheet';
import { Button, Select, Switch } from './ui';
import { uid } from '../lib/rng';

/** Demo-only controls so one phone can play every person. Not part of the real app. */
export function DemoSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const meId = useStore((s) => s.meId);
  const circle = useStore((s) => s.circles.find((c) => c.id === id));
  const forceReveal = useStore((s) => (id ? !!s.forceReveal[id] : false));
  const tampered = useStore((s) => (id ? !!s.tampered[id] : false));

  return (
    <Sheet open={open} onClose={onClose} title="Demo controls" tone="night">
      <p className="demo__intro">
        For the demo only. These let one phone play every person in a circle. The real app has none of this.
      </p>

      {circle ? (
        <div className="demo__group">
          <label className="field__label" htmlFor="view-as">
            View {circle.name} as
          </label>
          <Select id="view-as" value={meId ?? ''} onChange={(e) => viewAs(e.target.value)}>
            {circle.members
              .filter((m) => !m.leftAt)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.id === circle.organizerId ? ' (organizer)' : ''}
                </option>
              ))}
          </Select>
          {circle.status === 'drawn' && (
            <>
              <Switch
                id="force-reveal"
                checked={forceReveal}
                onChange={(v) => setForceReveal(circle.id, v)}
                label="Jump to reveal night"
                hint="Pretend the reveal date has arrived."
              />
              <Switch
                id="tamper"
                checked={tampered}
                onChange={(v) => setTampered(circle.id, v)}
                label="Tamper with the sealed table"
                hint="Swap two recipients after the draw, as if someone edited the database. The reveal should catch it."
              />
            </>
          )}
        </div>
      ) : (
        <p className="demo__intro">Open a circle to switch people or jump to reveal night.</p>
      )}

      <div className="demo__actions">
        <Button
          variant="ghost"
          icon={<UserPlus size={18} aria-hidden />}
          onClick={() => {
            signIn(`guest-${uid().slice(0, 4)}@example.com`);
            onClose();
          }}
        >
          Be a new person
        </Button>
        <Button
          variant="ghost"
          icon={<RotateCcw size={18} aria-hidden />}
          onClick={() => {
            resetDemo();
            onClose();
            navigate('/');
          }}
        >
          Reset demo
        </Button>
      </div>
    </Sheet>
  );
}
