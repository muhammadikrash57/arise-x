import { cloneElement, isValidElement, useId } from 'react';
import type {
  InputHTMLAttributes,
  ReactElement,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

/** Form primitives — inputs, selects, textareas, fields. */

interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  required?: boolean;
}

export function Field({ label, htmlFor, hint, children, required }: FieldProps) {
  const autoId = useId();
  const fieldId = htmlFor ?? autoId;
  // Associate the label with its control: give the direct child an id when it
  // doesn't have one. Works with Input/Select/TextArea (which spread props)
  // and is harmless for composite children.
  const child =
    isValidElement(children) && !(children as ReactElement<{ id?: string }>).props.id
      ? cloneElement(children as ReactElement<{ id?: string }>, { id: fieldId })
      : children;
  return (
    <div className="field">
      <label className="field-label" htmlFor={fieldId}>
        {label}
        {required && <span className="field-required"> *</span>}
      </label>
      {child}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props;
  return <input className={`input ${className}`.trim()} {...rest} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = '', ...rest } = props;
  return <textarea className={`input textarea ${className}`.trim()} {...rest} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = '', ...rest } = props;
  return <select className={`input select ${className}`.trim()} {...rest} />;
}
