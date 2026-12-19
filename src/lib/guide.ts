const KEY = 'santa-shuffle-guide';

export function guideSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

export function markGuideSeen() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    return;
  }
}

export const GUIDE: { title: string; text: string }[] = [
  {
    title: 'Start or join a circle',
    text: 'One person, the organizer, makes a circle and shares its invite link on WhatsApp. Everyone else opens the link and types their name and city.',
  },
  {
    title: 'Add your wishlist',
    text: 'Write a few gift ideas, and anything you never want. Only the person buying for you will see them.',
  },
  {
    title: 'Names are drawn',
    text: 'When everyone has joined, the organizer taps Draw. Nobody can see who got whom, not even the organizer.',
  },
  {
    title: 'Open your envelope',
    text: 'Tap your envelope to see who you are buying for. Keep it a secret until reveal night.',
  },
  {
    title: 'Buy and post the gift',
    text: 'Tick “I’ve bought it”, then post it by the date the app shows for your two cities. Tick “I’ve shipped it” and add a photo of the receipt.',
  },
  {
    title: 'Tick when yours arrives',
    text: 'When a parcel reaches you, tick “My gift has arrived”. The organizer can then see that nobody was left out.',
  },
  {
    title: 'Reveal night',
    text: 'On the reveal date everyone finds out who their Santa was, and every phone checks that the draw was never changed.',
  },
];
