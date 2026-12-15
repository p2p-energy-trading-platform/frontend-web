import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '#/components/ui/button';
import { Field } from '#/components/ui/field';

interface RegistrationActionsProps {
  onCancel?: () => void;
  onSkip: () => void;
  pending: boolean;
  skipIcon?: ReactNode;
  children: ReactNode;
}

export function RegistrationActions({
  onCancel,
  onSkip,
  pending,
  skipIcon,
  children,
}: RegistrationActionsProps) {
  if (onCancel) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={pending} className="px-4">
          {children}
        </Button>
      </div>
    );
  }

  return (
    <Field orientation="horizontal">
      <Button
        type="button"
        variant="outline"
        onClick={onSkip}
        disabled={pending}
        className="h-12 flex-1 rounded-xl"
      >
        {skipIcon}
        Skip for Now
      </Button>
      <Button
        type="submit"
        disabled={pending}
        className="h-12 flex-1 rounded-xl"
      >
        {children}
        <Check className="size-4" />
      </Button>
    </Field>
  );
}
