import { MailQuestion } from 'lucide-react';
import { Page } from '../components/Page';
import { ButtonLink } from '../components/ui';

export default function NotFound() {
  return (
    <Page back="/">
      <div className="empty empty--night">
        <MailQuestion size={44} aria-hidden className="empty__icon" />
        <h1>Return to sender</h1>
        <p className="muted-night">This page doesn’t exist. The link may be old or cut short.</p>
        <ButtonLink to="/" variant="primary">
          Back to my circles
        </ButtonLink>
      </div>
    </Page>
  );
}
