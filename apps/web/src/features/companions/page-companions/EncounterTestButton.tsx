/** Temporary manual trigger. Remove this component and its one call site after tuning. */
export function EncounterTestButton({
  spawn,
  disabled = false,
}: {
  spawn: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="page-encounter-test"
      onClick={spawn}
      disabled={disabled}
    >
      召来小电
    </button>
  );
}
