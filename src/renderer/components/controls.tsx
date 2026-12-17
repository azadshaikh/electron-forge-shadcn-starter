import type { ReactNode } from 'react';
import { Switch } from '@/components/ui/switch';
import { SettingsRow } from '@/components/settings-layout';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { change } from '@/bridge';

export function Option({
  label,
  hint,
  name,
  checked,
  disabled = false,
}: {
  label: string;
  hint: string;
  name: string;
  checked: boolean;
  disabled?: boolean;
}) {
  return (
    <SettingsRow id={name} label={label} hint={hint} disabled={disabled} compact>
      <Switch
        id={name}
        aria-describedby={name + '-hint'}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => change(name, v)}
      />
    </SettingsRow>
  );
}
export function Choice({
  name,
  label,
  choices,
  value,
  disabled = false,
}: {
  name: string;
  label: string;
  choices: [string, ReactNode][];
  value: string;
  disabled?: boolean;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      disabled={disabled}
      variant="outline"
      value={[value]}
      onValueChange={(items) => {
        if (items[0]) void change(name, items[0]);
      }}
    >
      {choices.map(([id, text]) => (
        <ToggleGroupItem key={id} value={id}>
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
export function Line({
  label,
  detail,
  children,
}: {
  label: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="line">
      <div>
        <h3>{label}</h3>
        <p>{detail}</p>
      </div>
      {children}
    </div>
  );
}
