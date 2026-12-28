/** Écran 2 — Récapitulatif : ce que contient le fichier produit, et quoi en faire. */
'use client';

import {
  Bookmark, BookmarkX, BookOpen, Check, CloudCheck, CopyMinus, Download, FileInput, GitMerge, Highlighter, RefreshCw,
  Share2, StickyNote, TriangleAlert, type LucideIcon,
} from 'lucide-react';

import type { ErrorView } from '@core/errors';
import * as fmt from '@core/format';
import type { MergeReport } from '@core/merge';
import { RESTORE_STEPS } from '@core/restore';

import { Card, ErrorNotice, Eyebrow, PrimaryButton, SecondaryButton, Spinner, TextButton } from './kit';
import s from './screens.module.css';

export interface SummaryScreenProps {
  report: MergeReport;
  fileName: string;
  /** Taille de l'archive produite, en octets. */
  fileSize: number;
  busy: boolean;
  /** Confirmation de téléchargement ou de partage, affichée sous les boutons. */
  status: string | null;
  error: ErrorView | null;
  /** Absent quand le navigateur ne sait pas partager un fichier. */
  onShare?: () => void;
  /** Absent dans le même cas : l'ouverture passe par le menu de partage. */
  onOpenInJwLibrary?: () => void;
  /** Rappeler comment restaurer, une fois le fichier téléchargé ou transmis. */
  showSteps: boolean;
  onDismissError: () => void;
  onDownload: () => void;
  onClose: () => void;
  /** Enregistrement dans le compte, quand un compte est connecté. */
  cloudSave?: CloudSave | null;
  /** Place la fusion enregistrée dans l'emplacement A, pour la prochaine fusion. */
  onPromote?: (mergeId: string) => void;
}

export type CloudSave =
  /** `ratio` : part du fichier déjà envoyée, une fois l'envoi commencé. */
  | { state: 'saving'; ratio?: number }
  /** `notes` : les emplacements laissés en place (voir `describeKeptSlot`). */
  | { state: 'saved'; notes?: string[]; mergeId?: string }
  | { state: 'error'; error: ErrorView; onRetry: () => void };

/** « Préparation… », « Envoi 42 % », puis « Finalisation… » quand tout est parti. */
export function uploadLabel(ratio?: number): string {
  if (ratio === undefined) return 'Préparation…';
  return ratio < 1 ? `Envoi ${fmt.percent(ratio)}` : 'Finalisation…';
}

/** Où en est l'enregistrement de la fusion dans le compte. */
function CloudSaveLine({ save }: { save: CloudSave }) {
  if (save.state === 'saving') {
    return <p className={s.cloudSave}><Spinner /> {uploadLabel(save.ratio)}</p>;
  }
  if (save.state === 'saved') {
    return (
      <>
        <p className={`${s.cloudSave} ${s.cloudSaved}`}><CloudCheck size={16} aria-hidden />Dans ton compte</p>
        {save.notes?.map((note) => <p key={note} className={s.cloudNote}>{note}</p>)}
      </>
    );
  }
  return (
    <div className={s.cloudSaveError}>
      <ErrorNotice error={save.error} />
      <SecondaryButton icon={RefreshCw} label="Réessayer" onClick={save.onRetry} />
    </div>
  );
}

export function SummaryScreen({
  report, fileName, fileSize, busy, status, error, onDismissError, onDownload, onShare,
  onOpenInJwLibrary, showSteps, onClose, cloudSave, onPromote,
}: SummaryScreenProps) {
  // Les trois premières lignes sont celles de la maquette ; les suivantes
  // n'apparaissent que lorsqu'elles ont quelque chose à dire.
  const rows: { icon: LucideIcon; label: string; value: string; dim?: boolean }[] = [
    { icon: StickyNote, label: 'Notes', value: fmt.count(report.totals.notes) },
    { icon: Highlighter, label: 'Surlignages', value: fmt.count(report.totals.highlights) },
    { icon: Bookmark, label: 'Favoris', value: fmt.count(report.totals.bookmarks) },
  ];
  if (report.noteConflicts > 0) {
    rows.push({ icon: GitMerge, label: 'Notes réconciliées', value: fmt.count(report.noteConflicts) });
  }
  if (report.bookmarksSkipped > 0) {
    rows.push({ icon: BookmarkX, label: 'Favoris sans emplacement', value: fmt.count(report.bookmarksSkipped) });
  }
  rows.push({ icon: CopyMinus, label: 'Doublons ignorés', value: fmt.count(report.duplicates), dim: true });

  return (
    <div className={s.screen}>
      <div className={s.scroll}>
        <header className={s.header}>
          <div className={s.headerTop}>
            <span className={s.check} aria-hidden><Check size={22} /></span>
            <button
              type="button"
              className={s.close}
              aria-label="Fermer le récapitulatif"
              onClick={onClose}
              disabled={busy}
            >
              ✕
            </button>
          </div>
          <h1 className={`${s.title} ${s.summaryTitle}`}>Fusion terminée</h1>
          <p className={s.lead}>Tes deux sauvegardes d’origine sont intactes.</p>
        </header>

        <Card className={s.table}>
          {rows.map((row) => (
            <div key={row.label} className={s.row}>
              <span className={`${s.rowLabel} ${s.withIcon}`}><row.icon size={16} aria-hidden />{row.label}</span>
              <span className={`${s.rowValue} ${row.dim ? s.rowValueDim : ''}`}>{row.value}</span>
            </div>
          ))}
        </Card>

        <div className={s.output}>
          <Eyebrow>Fichier obtenu</Eyebrow>
          <p className={s.outputName}>{fileName}</p>
          <p className={s.meta}>{fmt.size(fileSize)} · prêt à restaurer</p>
          {cloudSave && <CloudSaveLine save={cloudSave} />}
        </div>

        {/*
          La restauration remplace intégralement la base locale : l'appareil
          qui ne reçoit pas ce fichier réintroduira son ancien état à sa
          prochaine sauvegarde. Le dire ici évite de perdre la fusion.
        */}
        <p className={`${s.caution} ${s.withIcon}`}>
          <TriangleAlert size={16} aria-hidden />
          À restaurer sur les deux appareils, sinon l’ancien état reviendra à la prochaine sauvegarde.
        </p>
      </div>

      <div className={s.footer}>
        {error && <ErrorNotice error={error} onDismiss={onDismissError} />}
        {showSteps && <p className={s.meta} role="status">{RESTORE_STEPS}</p>}
        <PrimaryButton icon={Download} label="Télécharger" onClick={onDownload} disabled={busy} />
        {onOpenInJwLibrary && (
          <SecondaryButton icon={BookOpen} label="Ouvrir dans JW Library" onClick={onOpenInJwLibrary} disabled={busy} />
        )}
        {onShare && <SecondaryButton icon={Share2} label="Partager" onClick={onShare} disabled={busy} />}
        {cloudSave?.state === 'saved' && cloudSave.mergeId && onPromote && (
          <SecondaryButton
            icon={FileInput}
            label="Utiliser comme A"
            onClick={() => onPromote(cloudSave.mergeId!)}
            disabled={busy}
          />
        )}
        {/*
          Télécharger n’est pas obligatoire : la fusion est faite, et quitter
          ce récapitulatif doit se dire autrement qu’avec le seul ✕.
        */}
        <TextButton label={status ? 'Terminer' : 'Terminer sans télécharger'} onClick={onClose} disabled={busy} />
      </div>
    </div>
  );
}
