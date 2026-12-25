import Link from 'next/link';
import styles from './MusicStudioCommand.module.css';

type StudioMode = 'artist' | 'ai';

type StudioMetric = { label: string; value: string | number };

type StudioCommandProps = {
  mode: StudioMode;
  accountLabel: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref: string;
  secondaryLabel: string;
  metrics: StudioMetric[];
};

const destinations = [
  { id: 'artist', label: 'Artist Studio', href: '/music/studio', icon: 'ti-adjustments' },
  { id: 'ai', label: 'AI Music', href: '/music/ai-studio', icon: 'ti-sparkles' },
  { id: 'videos', label: 'Music Videos', href: '/music/videos', icon: 'ti-video' },
  { id: 'catalogue', label: 'Music Catalogue', href: '/music', icon: 'ti-disc' },
] as const;

export default function MusicStudioCommand({
  mode, accountLabel, primaryHref, primaryLabel, secondaryHref, secondaryLabel, metrics,
}: StudioCommandProps) {
  const artist = mode === 'artist';

  return (
    <div className={styles.command}>
      <nav className={styles.nav} aria-label="Music studio navigation">
        {destinations.map((item) => (
          <Link key={item.id} href={item.href} aria-current={item.id === mode ? 'page' : undefined}
            className={item.id === mode ? styles.navActive : styles.navLink}>
            <i className={'ti ' + item.icon} aria-hidden="true" />
            {item.label}
          </Link>
        ))}
      </nav>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.brandLine}>
            <span className={styles.signal} aria-hidden="true" />
            RED PLANET MUSIC
          </div>
          <h1>{artist ? 'Music Studio' : 'AI Music Studio'}</h1>
          <p className={styles.heroDescription}>
            {artist
              ? 'Build release projects, manage private audio masters and prepare music for review.'
              : 'Organize rights-cleared beats, stems, reference audio and writing in your private library.'}
          </p>
          <p className={styles.accountLine}><i className="ti ti-user-circle" aria-hidden="true" /> {accountLabel}</p>
          <div className={styles.actions}>
            <Link className={styles.primary} href={primaryHref}>
              <i className={artist ? 'ti ti-plus' : 'ti ti-upload'} aria-hidden="true" />
              {primaryLabel}
            </Link>
            <Link className={styles.secondary} href={secondaryHref}>
              {secondaryLabel} <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </header>
      <dl className={styles.metrics} aria-label="Current workspace information">
        {metrics.map((metric) => (
          <div className={styles.metric} key={metric.label}>
            <dt>{metric.label}</dt>
            <dd>{metric.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
