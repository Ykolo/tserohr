/** Écran 1 — Accueil : choisir deux fichiers, régler les doublons, fusionner. */
import {
  Bookmark, Cloud, FilePlus, Highlighter, Merge, RefreshCw, StickyNote, Trash2, type LucideIcon,
} from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { BackupInfo } from '../backup-info';
import type { ConsentState } from '../consent';
import type { ErrorView } from '../errors';
import { CONSENT_DETAIL, CONSENT_LABEL } from '../legal';
import type { ConflictStrategy } from '../merge';
import * as fmt from '../format';
import { color, font, radius, space } from '../theme';
import {
  Card, DashedButton, ErrorNotice, Eyebrow, IconButton, PlusRule, PrimaryButton, ProgressBar, Segmented, TextLink,
} from './kit';
import { LegalLinks, openLegalPage } from './LegalLinks';

const STRATEGIES = [
  { value: 'newest', label: 'Version récente' },
  { value: 'keep-both', label: 'Tout garder' },
] as const satisfies readonly { value: ConflictStrategy; label: string }[];

/** Ce que le compte sait d'un emplacement, affiché sous sa carte. */
export interface CloudLine {
  /** « iPhone · il y a 2 h », « Envoi… ». */
  text: string;
  /** Un envoi est en cours : la roue remplace le nuage. */
  sending?: boolean;
  /** Présent quand l'emplacement est occupé dans le compte : le vider. */
  onRemove?: () => void;
}

function Stat({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <View style={[styles.iconText, styles.stat]}>
      <Icon size={14} color={color.muted} />
      <Text style={styles.meta}>{children}</Text>
    </View>
  );
}

function FileSlot({ label, info, onPress, disabled, step, cloud }: {
  label: string;
  info: BackupInfo | null;
  onPress: () => void;
  disabled?: boolean;
  /** Phase de lecture en cours, tant que les compteurs manquent. */
  step?: string | null;
  cloud?: CloudLine | null;
}) {
  const slot = <FileSlotCard label={label} info={info} onPress={onPress} disabled={disabled} step={step} />;
  if (!info || !cloud) return slot;
  return (
    <View>
      {slot}
      <View style={styles.cloudRow}>
        <View style={[styles.iconText, styles.cloudLabel]}>
          {cloud.sending
            ? <ActivityIndicator size="small" color={color.accent} />
            : <Cloud size={14} color={color.faint} />}
          <Text style={styles.cloudText}>{cloud.text}</Text>
        </View>
        {cloud.onRemove && (
          <IconButton
            label={`Supprimer du compte — ${label}`}
            icon={<Trash2 size={18} color={color.danger} />}
            onPress={cloud.onRemove}
            disabled={disabled}
          />
        )}
      </View>
    </View>
  );
}

function FileSlotCard({ label, info, onPress, disabled, step }: {
  label: string;
  info: BackupInfo | null;
  onPress: () => void;
  disabled?: boolean;
  step?: string | null;
}) {
  if (!info) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} — choisir un fichier`}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.emptySlot, pressed && styles.emptySlotPressed, disabled && styles.dim]}
      >
        <Eyebrow tone={color.faint}>{label}</Eyebrow>
        <View style={styles.iconText}>
          <FilePlus size={18} color={color.ink} />
          <Text style={styles.emptyTitle}>Choisir un fichier</Text>
        </View>
        <Text style={styles.meta}>Sauvegarde .jwlibrary</Text>
      </Pressable>
    );
  }

  // La carte paraît dès le manifeste lu : nom, appareil, taille. Les
  // compteurs arrivent ensuite, quand la base a fini d'être décompressée.
  const card = (
    <Card style={styles.slot}>
      <View style={styles.slotHead}>
        <Eyebrow tone={color.accent}>{label}</Eyebrow>
        <Text style={styles.slotSize}>{fmt.size(info.size)}</Text>
      </View>
      <Text style={styles.slotName} numberOfLines={2}>{info.name}</Text>
      {info.counts ? (
        <View style={styles.slotStats}>
          <Stat icon={StickyNote}>{`${fmt.count(info.counts.notes)} notes`}</Stat>
          <Stat icon={Highlighter}>{`${fmt.count(info.counts.highlights)} surlignages`}</Stat>
          <Stat icon={Bookmark}>{`${fmt.count(info.counts.bookmarks)} favoris`}</Stat>
        </View>
      ) : (
        <View style={styles.slotLoading}>
          <ActivityIndicator size="small" color={color.accent} />
          <Text style={styles.meta}>{step ?? 'lecture'}…</Text>
        </View>
      )}
    </Card>
  );

  if (!info.counts) return <View accessibilityRole="progressbar">{card}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} — ${info.name}, appuyer pour remplacer`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressedCard, disabled && styles.dim]}
    >
      {card}
    </Pressable>
  );
}

export interface HomeScreenProps {
  fileA: BackupInfo | null;
  fileB: BackupInfo | null;
  strategy: ConflictStrategy;
  busy: boolean;
  /** Emplacement en cours de lecture, et phase atteinte. */
  reading: { slot: 'a' | 'b'; step: string } | null;
  /** Étape en cours et avancement global, pendant la fusion. */
  progress: { step: string; ratio: number } | null;
  error: ErrorView | null;
  onDismissError: () => void;
  onPick: (slot: 'a' | 'b') => void;
  onReplace: () => void;
  onStrategyChange: (value: ConflictStrategy) => void;
  onMerge: () => void;
  /** Synchronisation, quand un compte est connecté ; absente sinon, et l'écran ne change pas. */
  sync?: {
    lines: Record<'a' | 'b', CloudLine | null>;
    keepInAccount: boolean;
    onKeepChange: (keep: boolean) => void;
    /**
     * Le consentement au stockage (art. 9 RGPD) : tant qu'il manque, la case
     * « Garder aussi dans le compte » laisse place à la demande d'accord, et
     * rien ne part. `unknown` pendant sa lecture.
     */
    consent: ConsentState;
    onConsent: () => void;
  };
}

export function HomeScreen({
  fileA, fileB, strategy, busy, reading, progress, error,
  onDismissError, onPick, onReplace, onStrategyChange, onMerge, sync,
}: HomeScreenProps) {
  // Une carte qui n'affiche encore que son manifeste n'a pas de base à
  // fusionner : le bouton reste inerte tant que les deux lectures ne sont pas
  // terminées.
  const ready = !!fileA?.counts && !!fileB?.counts;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Eyebrow>Tserohr</Eyebrow>
          <Text style={styles.title}>Fusionner deux sauvegardes</Text>
        </View>

        <View style={styles.slots}>
          <FileSlot
            label="Fichier A"
            info={fileA}
            onPress={() => onPick('a')}
            disabled={busy}
            step={reading?.slot === 'a' ? reading.step : null}
            cloud={sync?.lines.a}
          />
          <PlusRule />
          <FileSlot
            label="Fichier B"
            info={fileB}
            onPress={() => onPick('b')}
            disabled={busy}
            step={reading?.slot === 'b' ? reading.step : null}
            cloud={sync?.lines.b}
          />
          {ready && (
            <DashedButton icon={RefreshCw} label="Remplacer un fichier" onPress={onReplace} disabled={busy} />
          )}
        </View>

        {sync?.consent === 'given' && (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: sync.keepInAccount, disabled: busy }}
            disabled={busy}
            onPress={() => sync.onKeepChange(!sync.keepInAccount)}
            style={({ pressed }) => [styles.keep, pressed && styles.pressedCard, busy && styles.dim]}
          >
            <View style={[styles.box, sync.keepInAccount && styles.boxOn]}>
              {sync.keepInAccount && <Text style={styles.boxMark}>✓</Text>}
            </View>
            <Cloud size={16} color={color.inkSoft} />
            <Text style={styles.keepLabel}>Garder dans le compte</Text>
          </Pressable>
        )}
        {sync?.consent === 'missing' && (
          <View style={styles.consent}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: false, disabled: busy }}
              accessibilityHint={CONSENT_DETAIL}
              disabled={busy}
              onPress={sync.onConsent}
              style={({ pressed }) => [styles.agree, pressed && styles.pressedCard, busy && styles.dim]}
            >
              <View style={[styles.box, styles.agreeBox]} />
              <View style={styles.agreeText}>
                <Text style={styles.keepLabel}>{CONSENT_LABEL}</Text>
                <Text style={styles.hint}>{CONSENT_DETAIL}</Text>
              </View>
            </Pressable>
            <TextLink small label="Politique de confidentialité" onPress={() => openLegalPage('/confidentialite')} />
          </View>
        )}

        <LegalLinks />
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.strategy}>
          <Eyebrow>En cas de doublon</Eyebrow>
          <Segmented
            options={STRATEGIES}
            value={strategy}
            onChange={onStrategyChange}
            disabled={busy}
          />
          <Text style={styles.hint}>
            {strategy === 'keep-both'
              ? 'Garde la note récente, l’ancienne en annexe.'
              : 'Garde seulement la note la plus récente.'}
          </Text>
        </View>

        {error && <ErrorNotice error={error} onDismiss={onDismissError} />}

        {busy && progress && (
          <View style={styles.progress}>
            <ProgressBar ratio={progress.ratio} />
            <Text style={styles.progressLabel}>
              {progress.step} · {fmt.percent(progress.ratio)}
            </Text>
          </View>
        )}

        <PrimaryButton
          icon={Merge}
          label={busy ? 'Fusion en cours…' : 'Fusionner'}
          onPress={onMerge}
          disabled={!ready || busy}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingTop: space.screenTop, paddingHorizontal: space.gutter, paddingBottom: 24 },

  header: { gap: 6 },
  title: { fontFamily: font.serif, fontSize: 34, lineHeight: 38, color: color.ink },

  slots: { marginTop: 28, gap: 12 },

  slot: { padding: 18, gap: 10 },
  slotHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slotSize: { fontFamily: font.sans, fontSize: 13, color: color.fainter },
  slotName: { fontFamily: font.sansSemi, fontSize: 17, color: color.ink },
  // L'espacement passe par des marges et non par `gap`. Sur un conteneur en
  // `flexWrap: 'wrap'`, la répartition de `gap` entre les lignes est le point de
  // Yoga soupçonné d'avoir figé le thread JS au moment précis où cette rangée
  // apparaissait. Des marges donnent la même image sans emprunter ce chemin.
  slotStats: { flexDirection: 'row', flexWrap: 'wrap' },
  stat: { marginRight: 18, marginTop: 2 },
  pressedCard: { opacity: 0.7 },
  dim: { opacity: 0.5 },

  emptySlot: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.outline,
    borderRadius: radius.card,
    padding: 18,
    gap: 8,
  },
  emptySlotPressed: { borderColor: color.accent },

  slotLoading: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  emptyTitle: { fontFamily: font.sansSemi, fontSize: 17, color: color.ink },

  meta: { fontFamily: font.sans, fontSize: 13, color: color.muted },

  footer: {
    paddingHorizontal: space.gutter,
    paddingTop: 16,
    paddingBottom: 4,
    gap: 16,
  },
  strategy: { gap: 10 },
  hint: { fontFamily: font.sans, fontSize: 13, lineHeight: 18, color: color.fainter },

  progress: { gap: 8 },
  progressLabel: { fontFamily: font.sansMedium, fontSize: 13, color: color.muted },

  cloudRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    paddingHorizontal: 4,
  },
  iconText: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cloudLabel: { flexShrink: 1 },
  cloudText: { flexShrink: 1, fontFamily: font.sans, fontSize: 12, lineHeight: 17, color: color.faint },

  keep: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: color.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: color.accent, borderColor: color.accent },
  boxMark: { fontFamily: font.sansSemi, fontSize: 13, lineHeight: 15, color: color.onAccent },
  keepLabel: { flexShrink: 1, fontFamily: font.sans, fontSize: 14, color: color.inkSoft },

  consent: { marginTop: 18, gap: 8, alignItems: 'flex-start' },
  agree: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  agreeBox: { marginTop: 1 },
  agreeText: { flexShrink: 1, gap: 4 },
});
