import { type ReactNode } from 'react';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { change } from '@/bridge';

export function SettingsGroup({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <FieldSet className="settings-group">
      <FieldLegend
        className={
          action ? 'flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1' : undefined
        }
      >
        {title}
        {action}
      </FieldLegend>
      <FieldGroup>{children}</FieldGroup>
    </FieldSet>
  );
}

export function SettingsRow({
  id,
  label,
  hint,
  compact = false,
  disabled,
  children,
}: {
  id?: string;
  label: string;
  hint?: ReactNode;
  compact?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Field
      orientation={compact ? 'horizontal' : 'responsive'}
      className="settings-row"
      data-disabled={disabled || undefined}
    >
      <FieldContent className="min-w-0">
        {id ? <FieldLabel htmlFor={id}>{label}</FieldLabel> : <FieldTitle>{label}</FieldTitle>}
        {hint && <FieldDescription id={id ? id + '-hint' : undefined}>{hint}</FieldDescription>}
      </FieldContent>
      <div className="settings-control">{children}</div>
    </Field>
  );
}

export function SelectSetting({
  name,
  label,
  hint,
  value,
  options,
  disabled,
}: {
  name: 'theme' | 'language' | 'channel';
  label: string;
  hint: string;
  value: string;
  options: [string, string][];
  disabled?: boolean;
}) {
  return (
    <SettingsRow id={name} label={label} hint={hint} disabled={disabled}>
      <NativeSelect
        id={name}
        aria-describedby={name + '-hint'}
        className="w-full"
        value={value}
        onChange={(event) => change(name, event.target.value)}
        disabled={disabled}
      >
        {options.map(([key, text]) => (
          <NativeSelectOption key={key} value={key}>
            {text}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </SettingsRow>
  );
}
