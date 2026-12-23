/**
 * Briques d'interface reprises du canvas « Fusion Sauvegardes », comme
 * `src/ui/kit.tsx` côté mobile — en éléments HTML plutôt qu'en vues natives.
 */
'use client';

import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react';
import { useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';

import { OTP_LENGTH } from '@core/account-flow';
import type { ErrorView } from '@core/errors';

import s from './kit.module.css';
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from './ui/input-otp';

export function Eyebrow({ children, tone }: { children: ReactNode; tone?: 'accent' | 'faint' }) {
  return <p className={`${s.eyebrow} ${tone ? s[tone] : ''}`}>{children}</p>;
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`${s.card} ${className}`}>{children}</div>;
}

interface ButtonProps {
  label: ReactNode;
  /** Icône décorative, devant le libellé. */
  icon?: LucideIcon;
  onClick?: () => void;
  disabled?: boolean;
}

function ButtonContent({ label, icon: Icon }: Pick<ButtonProps, 'label' | 'icon'>) {
  return <>{Icon && <Icon size={18} aria-hidden />}{label}</>;
}

/** `submit` dans un formulaire, pour que la touche Entrée le valide. */
export function PrimaryButton({ label, icon, onClick, disabled, type = 'button' }: ButtonProps & { type?: 'button' | 'submit' }) {
  return <button type={type} className={s.primary} onClick={onClick} disabled={disabled}><ButtonContent label={label} icon={icon} /></button>;
}

/** Champ de formulaire avec son libellé. */
export function TextField({ label, hint, ...input }: {
  label: string;
  hint?: string;
} & Pick<InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange' | 'autoComplete' | 'required' | 'minLength' | 'disabled' | 'name' | 'inputMode' | 'autoFocus'>) {
  return (
    <label className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      <input className={s.input} {...input} />
      {hint && <span className={s.fieldHint}>{hint}</span>}
    </label>
  );
}

export function SecondaryButton({ label, icon, onClick, disabled }: ButtonProps) {
  return <button type="button" className={s.secondary} onClick={onClick} disabled={disabled}><ButtonContent label={label} icon={icon} /></button>;
}

/** Action irréversible (« Supprimer définitivement »). `submit` dans un formulaire. */
export function DangerButton({ label, icon, onClick, disabled, type = 'button' }: ButtonProps & {
  type?: 'button' | 'submit';
}) {
  return <button type={type} className={s.danger} onClick={onClick} disabled={disabled}><ButtonContent label={label} icon={icon} /></button>;
}

/**
 * Bouton fait d'une seule icône. `label` est lu par les lecteurs d'écran ;
 * `tip` (par défaut `label`) s'affiche en infobulle au survol comme au
 * focus clavier.
 */
export function IconButton({ label, tip, icon, onClick, disabled, tone = 'default' }: {
  label: string;
  tip?: string;
  icon: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  tone?: 'default' | 'accent' | 'danger';
}) {
  return (
    <button
      type="button"
      className={`${s.iconButton} ${tone !== 'default' ? s[`icon_${tone}`] : ''}`}
      aria-label={label}
      data-tip={tip ?? label}
      onClick={onClick}
      disabled={disabled}
    >
      {icon}
    </button>
  );
}

/**
 * Champ mot de passe, avec un bouton œil pour l'afficher en clair. `error`
 * s'affiche sous le champ et le marque invalide.
 */
export function PasswordField({ label, hint, error, ...input }: {
  label: string;
  hint?: string;
  error?: string | null;
} & Pick<InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'autoComplete' | 'required' | 'minLength' | 'disabled' | 'name' | 'autoFocus'>) {
  const [visible, setVisible] = useState(false);
  const describedBy = input.name ? `${input.name}-message` : undefined;
  return (
    <label className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      <span className={s.passwordWrap}>
        <input
          className={`${s.input} ${s.passwordInput}`}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? describedBy : undefined}
          {...input}
        />
        <button
          type="button"
          className={s.reveal}
          aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          disabled={input.disabled}
        >
          {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </span>
      {error
        ? <span id={describedBy} className={s.fieldError} role="alert">{error}</span>
        : hint && <span id={describedBy} className={s.fieldHint}>{hint}</span>}
    </label>
  );
}

export function DashedButton({ label, icon, onClick, disabled }: ButtonProps) {
  return <button type="button" className={s.dashed} onClick={onClick} disabled={disabled}><ButtonContent label={label} icon={icon} /></button>;
}

/** Lien souligné : « Terminer sans enregistrer ». `end` l'aligne à droite, sous un champ. */
export function TextButton({ label, onClick, disabled, align = 'center' }: Omit<ButtonProps, 'icon'> & { align?: 'center' | 'end' }) {
  return (
    <button type="button" className={align === 'end' ? `${s.text} ${s.textEnd}` : s.text} onClick={onClick} disabled={disabled}>
      {label}
    </button>
  );
}

/**
 * Le code reçu par e-mail : six cases, en deux groupes de trois comme dans
 * l'e-mail. Un code collé avec espaces ou tiret (« 123 456 ») passe tel quel.
 */
export function OtpField({ label, value, onChange, disabled, autoFocus }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const half = Math.ceil(OTP_LENGTH / 2);
  const slots = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, i) => <InputOTPSlot key={from + i} index={from + i} />);
  return (
    <label className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      <InputOTP
        maxLength={OTP_LENGTH}
        pattern={REGEXP_ONLY_DIGITS}
        pasteTransformer={(text) => text.replace(/\D/g, '')}
        name="one-time-code"
        autoComplete="one-time-code"
        inputMode="numeric"
        required
        value={value}
        onChange={onChange}
        disabled={disabled}
        autoFocus={autoFocus}
      >
        <InputOTPGroup>{slots(0, half)}</InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>{slots(half, OTP_LENGTH)}</InputOTPGroup>
      </InputOTP>
    </label>
  );
}

/** Séparateur « — + — » entre les deux fichiers. */
export function PlusRule() {
  return (
    <div className={s.plusRule} aria-hidden>
      <span className={s.rule} />
      <span className={s.plus}>+</span>
      <span className={s.rule} />
    </div>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/** Segment à pastille : choix du traitement des doublons, onglets. */
export function Segmented<T extends string>({ options, value, onChange, variant = 'compact', disabled, label }: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'compact' | 'tabs';
  disabled?: boolean;
  label: string;
}) {
  const tabs = variant === 'tabs';
  return (
    <div role={tabs ? 'tablist' : 'radiogroup'} aria-label={label} className={tabs ? s.tabTrack : s.segmentTrack}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role={tabs ? 'tab' : 'radio'}
            aria-selected={tabs ? active : undefined}
            aria-checked={tabs ? undefined : active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`${tabs ? s.tabItem : s.segmentItem} ${active ? s.active : ''}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Barre d'avancement de la fusion. */
export function ProgressBar({ ratio }: { ratio: number }) {
  const value = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
  return (
    <div className={s.progressTrack} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={s.progressFill} style={{ width: `${value}%` } as CSSProperties} />
    </div>
  );
}

/** Indicateur d'activité, à la place de l'`ActivityIndicator` natif. */
export function Spinner() {
  return <span className={s.spinner} aria-hidden />;
}

/**
 * Encart d'erreur : ce qui s'est passé, puis quoi faire. Le message technique
 * est replié derrière « Détail technique », et déjà écrit en entier dans la
 * console du navigateur.
 */
export function ErrorNotice({ error, onDismiss }: { error: ErrorView; onDismiss?: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className={s.notice} role="alert">
      <div className={s.noticeHead}>
        <p className={s.noticeTitle}>{error.title}</p>
        {onDismiss && (
          <button type="button" className={s.noticeClose} aria-label="Fermer le message d’erreur" onClick={onDismiss}>
            ✕
          </button>
        )}
      </div>
      <p className={s.noticeMessage}>{error.message}</p>
      {error.hint && <p className={s.noticeHint}>{error.hint}</p>}
      <button type="button" className={s.noticeToggle} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? 'Masquer le détail' : 'Détail technique'}
      </button>
      {open && <p className={s.noticeTechnical}>{error.technical}</p>}
    </div>
  );
}
