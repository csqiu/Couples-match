/** The two applicant statements as required checkboxes (names attest_1, attest_2). */
export function AttestationChecks({ statements }: { statements: [string, string] }) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2 text-sm font-medium">Before you continue</legend>
      {statements.map((text, i) => (
        <label key={i} className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            name={`attest_${i + 1}`}
            required
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--action)]"
          />
          <span>{text}</span>
        </label>
      ))}
    </fieldset>
  );
}
