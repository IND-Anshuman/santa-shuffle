import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, Loader2, Lock } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'wax' | 'quiet';

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  block?: boolean;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = 'secondary', block, loading, icon, children, className = '', disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={`btn btn--${variant}${block ? ' btn--block' : ''} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 className="btn__spin" size={18} aria-hidden /> : icon}
      <span>{children}</span>
    </button>
  );
});

interface BtnLinkProps extends LinkProps {
  variant?: Variant;
  block?: boolean;
  icon?: ReactNode;
}

export function ButtonLink({ variant = 'secondary', block, icon, children, className = '', ...rest }: BtnLinkProps) {
  return (
    <Link className={`btn btn--${variant}${block ? ' btn--block' : ''} ${className}`} {...rest}>
      {icon}
      <span>{children}</span>
    </Link>
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="field__error" id={`${htmlFor}-error`} role="alert">
          <AlertTriangle size={14} aria-hidden /> {error}
        </p>
      ) : hint ? (
        <p className="field__hint" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput(
  { className = '', ...props },
  ref,
) {
  return <input ref={ref} className={`input ${className}`} {...props} />;
});

export function TextArea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`input input--area ${className}`} {...props} />;
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="select">
      <select className={`input ${className}`} {...props}>
        {children}
      </select>
    </div>
  );
}

export function Switch({
  id,
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  id: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <label className="switch" htmlFor={id} aria-disabled={disabled || undefined} style={disabled ? { opacity: 0.55 } : undefined}>
      <span className="switch__text">
        <span className="switch__label">{label}</span>
        {hint && <span className="switch__hint">{hint}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="switch__input"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="switch__track" aria-hidden>
        <span className="switch__thumb" />
      </span>
    </label>
  );
}

type Tone = 'info' | 'ok' | 'warn' | 'secret';
const toneIcon: Record<Tone, ReactNode> = {
  info: <Info size={18} aria-hidden />,
  ok: <CheckCircle2 size={18} aria-hidden />,
  warn: <AlertTriangle size={18} aria-hidden />,
  secret: <Lock size={18} aria-hidden />,
};

export function Banner({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={`banner banner--${tone}`} role={tone === 'warn' ? 'alert' : 'status'}>
      <span className="banner__icon">{toneIcon[tone]}</span>
      <div className="banner__body">
        {title && <p className="banner__title">{title}</p>}
        {children && <div className="banner__text">{children}</div>}
        {action && <div className="banner__action">{action}</div>}
      </div>
    </div>
  );
}

export function SecretNote({ children }: { children: ReactNode }) {
  return (
    <p className="secret-note">
      <Lock size={14} aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function Card({ children, className = '', as: As = 'section' }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' }) {
  return <As className={`paper card ${className}`}>{children}</As>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="section-title">
      <h2>{children}</h2>
      {aside}
    </div>
  );
}
