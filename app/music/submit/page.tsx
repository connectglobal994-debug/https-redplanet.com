import { redirect } from 'next/navigation';

// Keep one canonical release-submission workflow so paid review gates
// cannot be bypassed through the legacy form.
export default function LegacyMusicSubmissionRedirect() {
  redirect('/music/studio');
}
