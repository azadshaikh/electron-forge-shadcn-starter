import { ArrowUpRight, BookMarked, CircleArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { local as t, perform, type DesktopState } from '@/bridge';
import { settingsPages } from '@/navigation';
import { settingsContent } from '@/settings-pages';
import type { SettingsScreen } from '../shared/preferences';

export default function SettingsView({ page, s }: { page: SettingsScreen; s: DesktopState }) {
  const pages = settingsPages(s.name);
  const current = pages.find((item) => item.key === page)!;
  const Content = settingsContent[page];
  const updatesLabel = t('Open Updates', 'Abrir actualizaciones') + ' · ' + s.version;
  return (
    <div className="settings-layout">
      <aside className="settings-sidebar" aria-label={t('Settings', 'Ajustes')}>
        <div className="settings-directory">
          <h1 className="settings-heading">{t('Settings', 'Ajustes')}</h1>
          <nav aria-label={t('Settings sections', 'Secciones de ajustes')}>
            {pages.map(({ key, label, icon: Icon }) => (
              <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined}>
                <Icon aria-hidden="true" />
                {label}
              </a>
            ))}
          </nav>
        </div>
        <footer>
          <Button
            variant="ghost"
            size="sm"
            className="repo"
            aria-label={t('GitHub repository', 'Repositorio GitHub')}
            onClick={() => perform('github')}
          >
            <BookMarked data-icon="inline-start" />
            GitHub
            <ArrowUpRight data-icon="inline-end" />
          </Button>
          <a
            href="#updates"
            aria-label={updatesLabel}
            title={updatesLabel}
            aria-current={page === 'updates' ? 'page' : undefined}
          >
            <span>{s.version}</span>
            <CircleArrowUp size={14} aria-hidden="true" />
          </a>
        </footer>
      </aside>
      <section className="settings-scroll" key={page} aria-labelledby="settings-title">
        <div className="settings-page">
          <header>
            <h2 id="settings-title">{current.label}</h2>
            <p>{current.description}</p>
          </header>
          <Content s={s} />
        </div>
      </section>
    </div>
  );
}
