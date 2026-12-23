/** Écran 2 — Récapitulatif : ce que contient le fichier produit, et quoi en faire. */
import {
  Bookmark, BookmarkX, BookOpen, Check, CloudCheck, CopyMinus, FileInput, GitMerge, Highlighter, RefreshCw, Save,
  Share2, StickyNote, TriangleAlert, type LucideIcon,
} from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { ErrorView } from '../errors';
import * as fmt from '../format';
import type { MergeReport } from '../merge';
import { color, font, radius, space } from '../theme';
import { Card, ErrorNotice, Eyebrow, PrimaryButton, SecondaryButton } from './kit';

/** Où en est l'enregistrement de la fusion dans le compte. */
export type CloudSave =
  | { state: 'saving' }
  /** `notes` : les emplacements laissés en place (voir `describeKeptSlot`). */
  | { state: 'saved'; notes?: string[]; mergeId?: string }
  | { state: 'error'; error: ErrorView; onRetry: () => void };

function CloudSaveLine({ save }: { save: CloudSave }) {
  if (save.state === 'saving') {
    return (
      <View style={styles.cloudSave}>
        <ActivityIndicator size="small" color={color.accent} />
        <Text style={styles.cloudSaveText}>Enregistrement dans ton compte…</Text>
      </View>
    );
  }
  if (save.state === 'saved') {
    return (
      <View style={styles.cloudSavedBlock}>
        <View style={styles.cloudSave}>
          <CloudCheck size={16} color={color.accent} />
          <Text style={[styles.cloudSaveText, styles.cloudSaved]}>Dans ton compte</Text>
        </View>
        {save.notes?.map((note) => <Text key={note} style={styles.cloudNote}>{note}</Text>)}
      </View>
    );
  }
  return (
    <View style={styles.cloudSaveError}>
      <ErrorNotice error={save.error} />
      <SecondaryButton icon={RefreshCw} label="Réessayer" onPress={save.onRetry} />
    </View>
  );
}

function Row({ icon: Icon, label, value, dim, last }: {
  icon: LucideIcon;
  label: string;
  value: string;
  dim?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.rowHead}>
        <Icon size={16} color={color.muted} />
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <Text style={[styles.rowValue, dim && styles.rowValueDim]}>{value}</Text>
    </View>
  );
}

export interface SummaryScreenProps {
  report: MergeReport;
  fileName: string;
  /** Taille de l'archive produite, en octets. */
  fileSize: number;
  busy: boolean;
  /** Confirmation d'enregistrement ou de partage, affichée sous les boutons. */
  status: string | null;
  error: ErrorView | null;
  onDismissError: () => void;
  onSave: () => void;
  /** Remet le fichier au système, pour que JW Library puisse le prendre. */
  onOpenInJwLibrary: () => void;
  onShare: () => void;
  onClose: () => void;
  /** Enregistrement dans le compte, quand un compte est connecté. */
  cloudSave?: CloudSave | null;
  /** Place la fusion enregistrée dans l'emplacement A, pour la prochaine fusion. */
  onPromote?: (mergeId: string) => void;
}

export function SummaryScreen({
  report, fileName, fileSize, busy, status, error, onDismissError, onSave, onOpenInJwLibrary,
  onShare, onClose, cloudSave, onPromote,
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
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.check}><Check size={22} color={color.onAccent} /></View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fermer le récapitulatif"
              onPress={onClose}
              disabled={busy}
              style={({ pressed }) => [styles.close, pressed && styles.closePressed, busy && styles.dim]}
            >
              <Text style={styles.closeMark}>✕</Text>
            </Pressable>
          </View>
          <Text style={styles.title}>Fusion terminée</Text>
          <Text style={styles.lead}>
            Tes deux sauvegardes d’origine sont intactes.
          </Text>
        </View>

        <Card style={styles.table}>
          {rows.map((row, i) => (
            <Row key={row.label} {...row} last={i === rows.length - 1} />
          ))}
        </Card>

        <View style={styles.output}>
          <Eyebrow>Fichier obtenu</Eyebrow>
          <Text style={styles.outputName}>{fileName}</Text>
          <Text style={styles.outputMeta}>
            {fmt.size(fileSize)} · prêt à restaurer
          </Text>
          {cloudSave && <CloudSaveLine save={cloudSave} />}
        </View>

        {/*
          La restauration remplace intégralement la base locale : l'appareil
          qui ne reçoit pas ce fichier réintroduira son ancien état à sa
          prochaine sauvegarde. Le dire ici évite de perdre la fusion.
        */}
        <View style={styles.cautionRow}>
          <TriangleAlert size={16} color={color.fainter} />
          <Text style={styles.caution}>
            À restaurer sur les deux appareils, sinon l’ancien état reviendra à la prochaine sauvegarde.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {error && <ErrorNotice error={error} onDismiss={onDismissError} />}
        {status && !error && <Text style={styles.status}>{status}</Text>}
        <PrimaryButton icon={Save} label="Enregistrer" onPress={onSave} disabled={busy} />
        {/*
          L'ouverture passe par le sélecteur du système : c'est lui, et non
          nous, qui sait quelles apps acceptent un `.jwlibrary`. D'où un
          libellé qui nomme la destination attendue, et une confirmation qui
          rappelle ensuite le chemin à suivre dans JW Library.
        */}
        <SecondaryButton icon={BookOpen} label="Ouvrir dans JW Library" onPress={onOpenInJwLibrary} disabled={busy} />
        <SecondaryButton icon={Share2} label="Partager" onPress={onShare} disabled={busy} />
        {cloudSave?.state === 'saved' && cloudSave.mergeId && onPromote && (
          <SecondaryButton
            icon={FileInput}
            label="Utiliser comme A"
            onPress={() => onPromote(cloudSave.mergeId!)}
            disabled={busy}
          />
        )}
        {/*
          Ni enregistrer ni partager n'est obligatoire : la fusion est déjà
          faite et le fichier est déjà écrit. Le ✕ de l'en-tête permettait
          seul de sortir, mais rien n'y disait qu'on en avait le droit — d'où
          cette sortie nommée, à côté des actions qu'elle remplace.
        */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Terminer sans enregistrer le fichier"
          disabled={busy}
          hitSlop={8}
          onPress={onClose}
          style={({ pressed }) => [styles.finish, pressed && styles.finishPressed, busy && styles.dim]}
        >
          <Text style={styles.finishLabel}>Terminer sans enregistrer</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cloudSave: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  cloudSaveText: { fontFamily: font.sans, fontSize: 13, color: color.muted },
  cloudSaved: { fontFamily: font.sansMedium, color: color.accent },
  cloudSaveError: { gap: 10, marginTop: 10 },
  cloudSavedBlock: { gap: 4 },
  cloudNote: { fontFamily: font.sans, fontSize: 13, lineHeight: 18, color: color.muted },

  root: { flex: 1 },
  scroll: { paddingTop: space.screenTop, paddingHorizontal: space.gutter, paddingBottom: 24 },

  header: { gap: 8 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  check: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center',
  },
  close: {
    width: 36, height: 36, borderRadius: 18,
    borderWidth: 1, borderColor: color.outline,
    alignItems: 'center', justifyContent: 'center',
  },
  closePressed: { borderColor: color.faint },
  dim: { opacity: 0.5 },
  closeMark: { fontFamily: font.sansMedium, fontSize: 15, color: color.faint },
  title: { fontFamily: font.serif, fontSize: 32, lineHeight: 37, color: color.ink, marginTop: 10 },
  lead: { fontFamily: font.sans, fontSize: 15, lineHeight: 21, color: color.muted },

  table: { marginTop: 26, overflow: 'hidden' },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 16, paddingHorizontal: 18,
    borderBottomWidth: 1, borderBottomColor: color.divider,
  },
  rowLast: { borderBottomWidth: 0 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: { fontFamily: font.sans, fontSize: 15, color: color.inkSoft },
  rowValue: { fontFamily: font.sansSemi, fontSize: 15, color: color.ink },
  rowValueDim: { color: color.faint },

  output: {
    marginTop: 16,
    backgroundColor: color.sunken,
    borderRadius: radius.card,
    padding: 18,
    gap: 6,
  },
  outputName: { fontFamily: font.sansSemi, fontSize: 16, color: color.ink },
  outputMeta: { fontFamily: font.sans, fontSize: 13, color: color.muted },

  cautionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  caution: {
    flexShrink: 1,
    fontFamily: font.sans, fontSize: 13, lineHeight: 18, color: color.fainter,
  },

  footer: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: 4, gap: 10 },
  finish: { alignItems: 'center', paddingVertical: 6 },
  finishPressed: { opacity: 0.6 },
  finishLabel: {
    fontFamily: font.sansMedium,
    fontSize: 14,
    color: color.muted,
    textDecorationLine: 'underline',
  },
  status: { fontFamily: font.sansMedium, fontSize: 14, lineHeight: 19, color: color.accent },
});
