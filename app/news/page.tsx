import { redirect } from 'next/navigation';

// Keep the News Network inside the unified RED PLANET domain and RNN/TV experience.
export default function NewsRedirectPage() {
  redirect('/tv#news');
}
