export function openDatePicker(input: HTMLInputElement): void {
  if (input.disabled) return
  try {
    input.showPicker?.()
  } catch {
    input.focus()
  }
}
