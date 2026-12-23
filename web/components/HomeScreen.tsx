/** Écran 1 — Accueil : choisir deux fichiers, régler les doublons, fusionner. */
'use client';

import {
  Bookmark, Cloud, FilePlus, Highlighter, Merge, RefreshCw, ShieldCheck, StickyNote, Trash2, type LucideIcon,
} from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';

import type { BackupInfo } from '@core/backup-info';
import type { ErrorView } from '@core/errors';
import * as fmt from '@core/format';
import { CONSENT_DETAIL, CONSENT_LABEL } from '@core/legal';
import type { ConflictStrategy } from '@core/merge';

import {
  Card, DashedButton, ErrorNotice, Eyebrow, IconButton, PlusRule, PrimaryButton, ProgressBar, Segmented, Spinner,
  TextButton,
} from './kit';
import s from './screens.module.css';

type Slot = 'a' | 'b';

const STRATEGIES = [
  { value: 'newest', label: 'Version récente' },
  { value: 'keep-both', label: 'Tout garder' },
] as const satisfies readonly { value: ConflictStrategy; label: string }[];

/** Ce que le compte sait d'un emplacement, affiché sous sa carte. */
export interface CloudLine {
  /** « Chrome sur Windows · il y a 2 h », « Envoi 42 % ». */
  text: string;
  /** Un envoi est en cours : la roue remplace le nuage. */
  sending?: boolean;
  /** Présent quand l'emplacement est occupé dans le compte : le vider. */
  onRemove?: () => void;
}

function Stat({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return <span className={`${s.meta} ${s.withIcon}`}><Icon size={14} aria-hidden />{children}</span>;
}

function FileSlot({ label, info, onFile, disabled, step, cloud }: {
  label: string;
  info: BackupInfo | null;
  onFile: (file: File) => void;
  disabled?: boolean;
  /** Phase de lecture en cours, tant que les compteurs manquent. */
  step?: string | null;
  cloud?: CloudLine | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  // Sur ordinateur, on dépose volontiers le fichier plutôt que de le chercher :
  // la carte entière sert de zone de dépôt.
  const drop = {
    onDragOver: (e: DragEvent) => {
      if (disabled) return;
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer.files[0];
      if (file && !disabled) onFile(file);
    },
  };

  const picker = (
    <input
      ref={input}
      type="file"
      accept=".jwlibrary"
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Réinitialisé pour qu'un même fichier choisi deux fois déclenche bien.
        e.target.value = '';
        if (file) onFile(file);
      }}
    />
  );

  if (!info) {
    return (
      <>
        {picker}
        <button
          type="button"
          className={`${s.emptySlot} ${over ? s.over : ''}`}
          aria-label={`${label} — choisir un fichier`}
          disabled={disabled}
          onClick={() => input.current?.click()}
          {...drop}
        >
          <Eyebrow tone="faint">{label}</Eyebrow>
          <span className={`${s.slotName} ${s.withIcon}`}><FilePlus size={18} aria-hidden />Choisir un fichier</span>
          <span className={s.meta}>.jwlibrary, à choisir ou à déposer ici</span>
        </button>
      </>
    );
  }

  // La carte paraît dès le manifeste lu : nom, appareil, taille. Les
  // compteurs arrivent ensuite, quand la base a fini d'être décompressée.
  const card = (
    <Card className={`${s.slot} ${over ? s.over : ''}`}>
      <div className={s.slotHead}>
        <Eyebrow tone="accent">{label}</Eyebrow>
        <span className={s.slotSize}>{fmt.size(info.size)}</span>
      </div>
      <span className={s.slotName}>{info.name}</span>
      {info.counts ? (
        <span className={s.slotStats}>
          <Stat icon={StickyNote}>{`${fmt.count(info.counts.notes)} notes`}</Stat>
          <Stat icon={Highlighter}>{`${fmt.count(info.counts.highlights)} surlignages`}</Stat>
          <Stat icon={Bookmark}>{`${fmt.count(info.counts.bookmarks)} favoris`}</Stat>
        </span>
      ) : (
        <span className={s.slotLoading}>
          <Spinner />
          <span className={s.meta}>{step ?? 'lecture'}…</span>
        </span>
      )}
    </Card>
  );

  // Hors du bouton de la carte : un bouton ne peut pas en contenir un autre.
  const cloudRow = cloud && (
    <div className={s.cloudRow}>
      <span className={`${s.cloudText} ${s.withIcon}`}>
        {cloud.sending ? <Spinner /> : <Cloud size={14} aria-label="Dans le compte" />}
        {cloud.text}
      </span>
      {cloud.onRemove && (
        <IconButton
          label={`Supprimer le ${label.toLowerCase().replace(/[ab]$/, (c) => c.toUpperCase())} du compte`}
          tip="Supprimer du compte"
          tone="danger"
          icon={<Trash2 size={18} aria-hidden />}
          onClick={cloud.onRemove}
          disabled={disabled}
        />
      )}
    </div>
  );

  if (!info.counts) return <div aria-busy>{card}{cloudRow}</div>;

  return (
    <div>
      {picker}
      <button
        type="button"
        className={s.filledSlot}
        aria-label={`${label} — ${info.name}, cliquer pour remplacer`}
        disabled={disabled}
        onClick={() => input.current?.click()}
        {...drop}
      >
        {card}
      </button>
      {cloudRow}
    </div>
  );
}

export interface HomeScreenProps {
  fileA: BackupInfo | null;
  fileB: BackupInfo | null;
  strategy: ConflictStrategy;
  busy: boolean;
  /** Emplacement en cours de lecture, et phase atteinte. */
  reading: { slot: Slot; step: string } | null;
  /** Étape en cours et avancement global, pendant la fusion. */
  progress: { step: string; ratio: number } | null;
  error: ErrorView | null;
  onDismissError: () => void;
  onFile: (slot: Slot, file: File) => void;
  onStrategyChange: (value: ConflictStrategy) => void;
  onMerge: () => void;
  /**
   * Synchronisation, quand un compte est connecté ; absente sinon, et l'écran
   * reste alors exactement celui d'avant les comptes.
   */
  sync?: {
    lines: Record<Slot, CloudLine | null>;
    keepInAccount: boolean;
    onKeepChange: (keep: boolean) => void;
    /**
     * Le consentement au stockage (art. 9 RGPD) : tant qu'il manque, la case
     * « Garder aussi dans le compte » laisse place à la demande d'accord, et
     * rien ne part. `unknown` pendant sa lecture.
     */
    consent: 'given' | 'missing' | 'unknown';
    onConsent: () => void;
  };
}

export function HomeScreen({
  fileA, fileB, strategy, busy, reading, progress, error,
  onDismissError, onFile, onStrategyChange, onMerge, sync,
}: HomeScreenProps) {
  // Une carte qui n'affiche encore que son manifeste n'a pas de base à
  // fusionner : le bouton reste inerte tant que les deux lectures ne sont pas
  // terminées.
  const ready = !!fileA?.counts && !!fileB?.counts;
  // L'app mobile demande « lequel ? » dans une alerte native ; ici, les deux
  // cartes sont déjà cliquables, le bouton ne fait que le rappeler.
  const [replacing, setReplacing] = useState(false);

  return (
    <div className={s.screen}>
      <div className={s.scroll}>
        <header className={s.header}>
          <Eyebrow>Tserohr</Eyebrow>
          <h1 className={s.titleLarge}>Fusionner deux sauvegardes</h1>
        </header>

        <div className={s.slots}>
          <FileSlot
            label="Fichier A"
            info={fileA}
            onFile={(file) => { setReplacing(false); onFile('a', file); }}
            disabled={busy}
            step={reading?.slot === 'a' ? reading.step : null}
            cloud={sync?.lines.a}
          />
          <PlusRule />
          <FileSlot
            label="Fichier B"
            info={fileB}
            onFile={(file) => { setReplacing(false); onFile('b', file); }}
            disabled={busy}
            step={reading?.slot === 'b' ? reading.step : null}
            cloud={sync?.lines.b}
          />
          {ready && (replacing ? (
            <div className={s.replaceHint}>
              <p className={s.hint}>Clique sur la carte à remplacer.</p>
              <TextButton label="Annuler" onClick={() => setReplacing(false)} />
            </div>
          ) : (
            <DashedButton icon={RefreshCw} label="Remplacer un fichier" onClick={() => setReplacing(true)} disabled={busy} />
          ))}
        </div>

        {sync?.consent === 'given' && (
          <label className={s.keep}>
            <input
              type="checkbox"
              checked={sync.keepInAccount}
              onChange={(e) => sync.onKeepChange(e.target.checked)}
              disabled={busy}
            />
            <span className={s.withIcon}><Cloud size={16} aria-hidden />Garder dans le compte</span>
          </label>
        )}
        {sync?.consent === 'missing' && (
          <label className={`${s.agree} ${s.consentBlock}`}>
            <input type="checkbox" checked={false} onChange={() => sync.onConsent()} disabled={busy} />
            <span>
              {CONSENT_LABEL}
              <span className={s.agreeDetail}>
                {CONSENT_DETAIL}{' '}
                <a href="/confidentialite" target="_blank" rel="noopener">Politique de confidentialité</a>
              </span>
            </span>
          </label>
        )}

        <p className={`${s.privacy} ${s.withIcon}`}>
          <ShieldCheck size={16} aria-hidden />
          {sync?.consent === 'given'
            ? 'Fusion faite dans ce navigateur. Seuls les fichiers gardés dans le compte sont envoyés.'
            : 'Tout reste dans ce navigateur : rien n’est envoyé.'}
        </p>
      </div>

      <div className={s.footer}>
        <div className={s.strategy}>
          <Eyebrow>En cas de doublon</Eyebrow>
          <Segmented
            label="En cas de doublon"
            options={STRATEGIES}
            value={strategy}
            onChange={onStrategyChange}
            disabled={busy}
          />
          <p className={s.hint}>
            {strategy === 'keep-both'
              ? 'Garde la note récente, l’ancienne en annexe.'
              : 'Garde seulement la note la plus récente.'}
          </p>
        </div>

        {error && <ErrorNotice error={error} onDismiss={onDismissError} />}

        {busy && progress && (
          <div className={s.progress}>
            <ProgressBar ratio={progress.ratio} />
            <p className={s.progressLabel}>{progress.step} · {fmt.percent(progress.ratio)}</p>
          </div>
        )}

        <PrimaryButton
          icon={Merge}
          label={busy && progress ? 'Fusion en cours…' : 'Fusionner'}
          onClick={onMerge}
          disabled={!ready || busy}
        />
      </div>
    </div>
  );
}
