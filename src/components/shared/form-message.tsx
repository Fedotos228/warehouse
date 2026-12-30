export interface FormState {
  error?: string
  success?: string
}

export function FormMessage({ state }: { state: FormState }) {
  return (
    <div aria-live="polite" className="text-sm empty:hidden">
      {state.error && <p className="text-destructive">{state.error}</p>}
      {state.success && <p className="text-success">{state.success}</p>}
    </div>
  )
}
