import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * F1-AC5 and F2-AC2: invalid filters are ignored, and this says why. React escapes the
 * text, so nothing in a message is ever run as markup (F1-AC10).
 */
export function FilterWarnings({ warnings }: { warnings: readonly string[] }) {
  if (warnings.length === 0) return null;
  return (
    <Alert role="status">
      <AlertTitle>Some filters were ignored:</AlertTitle>
      <AlertDescription>
        <ul className="list-inside list-disc">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
