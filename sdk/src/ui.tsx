import { useEffect, useRef, useState, type RefAttributes } from "react";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import "./styles/ui.css";

const cx = (...names: (string | false | undefined)[]) =>
  names.filter(Boolean).join(" ");
type Div = HTMLAttributes<HTMLDivElement>;

export function Button({
  variant,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" }) {
  return (
    <button
      type="button"
      {...props}
      className={cx("cz-button", variant && "cz-primary", className)}
    />
  );
}
export function IconButton({
  label,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={cx("cz-button cz-icon", className)}
    />
  );
}
export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx("cz-field", className)} />;
}
export function TextArea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      spellCheck={false}
      {...props}
      className={cx("cz-field cz-area", className)}
    />
  );
}
export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx("cz-field", className)} />;
}
export function Checkbox({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className="cz-check">
      <input {...props} type="checkbox" />
      {label}
    </label>
  );
}
export function Toggle({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="cz-toggle">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />

      <span className="cz-toggle-track">
        <span className="cz-toggle-thumb" />
      </span>

      <span>{label}</span>
    </label>
  );
}
export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: string[];
  value: string;
  onChange: (tab: string) => void;
}) {
  return (
    <div className="cz-tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={tab === value}
          className="cz-tab"
          onClick={() => onChange(tab)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
export function Card({ className, ...props }: Div) {
  return <div {...props} className={cx("cz-card", className)} />;
}
export function Section({
  title,
  actions,
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="cz-stack">
      {(title || actions) && (
        <div className="cz-row cz-between">
          <h3 className="cz-title">{title}</h3>
          <div className="cz-row">{actions}</div>
        </div>
      )}
      {children}
    </section>
  );
}
export function Stack({ className, ...props }: Div) {
  return <div {...props} className={cx("cz-stack", className)} />;
}
export function Row({ className, ...props }: Div) {
  return <div {...props} className={cx("cz-row", className)} />;
}
export function Divider() {
  return <hr className="cz-divider" />;
}
export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="cz-state">{children}</div>;
}
export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="cz-state" role="status">
      {label}
    </div>
  );
}
export function ErrorMessage({ children }: { children: ReactNode }) {
  return children ? (
    <div className="cz-error" role="alert">
      {children}
    </div>
  ) : null;
}
export function CodeBlock({ children }: { children: ReactNode }) {
  return <pre className="cz-code">{children}</pre>;
}
export function ResultList({ className, ...props }: Div) {
  return <div {...props} className={cx("cz-results", className)} />;
}
export function ResultItem({
  title,
  subtitle,
  icon,
  actions,
  onClick,
  selected = false,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  onClick?: () => void;
  selected?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) return;

    ref.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [selected]);
  return (
    <div ref={ref}>
      <Card
        className={cx("cz-result", selected && "cz-result-selected", className)}
        onClick={onClick}
      >
        {icon}
        <div className="cz-copy">
          <strong>{title}</strong>
          {subtitle && <small>{subtitle}</small>}
        </div>
        {actions}
      </Card>
    </div>
  );
}
export function PageFooter({
  target,
  children,
}: {
  target?: HTMLElement | null;
  children: ReactNode;
}) {
  if (!target) return null;

  return createPortal(<div data-page-footer>{children}</div>, target);
}

export function FooterHint({
  keys,
  children,
}: {
  keys: string[];
  children: ReactNode;
}) {
  return (
    <span>
      {keys.map((key) => (
        <kbd key={key}>{key}</kbd>
      ))}
      {children}
    </span>
  );
}

interface Search {
  value: string;
  setValue(value: string): void;
  onSubmit(handler: (value: string) => void | Promise<void>): () => void;
}

export function useSubmit(
  search: Search,
  handler: (value: string) => void | Promise<void>,
) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(
    () => search.onSubmit((value) => latest.current(value)),
    [search.onSubmit],
  );
}

export function useEditor(
  search: Search,
  action?: (text: string) => string | void,
  initial = "",
) {
  const [text, setText] = useState(initial);
  useSubmit(search, (value) => {
    const next = value || text;
    const result = action?.(next);
    setText(typeof result === "string" ? result : next);
    if (value) search.setValue("");
  });
  return [text, setText] as const;
}
