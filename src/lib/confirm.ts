// Promise-based themed confirmation dialog. Usage:
//   if (!(await confirmDialog("Delete this patient?"))) return;
// The <ConfirmHost /> mounted in the root layout renders the dialog.
export function confirmDialog(message: string, confirmLabel?: string): Promise<boolean> {
  return new Promise((resolve) => {
    window.dispatchEvent(
      new CustomEvent("vms:confirm-request", { detail: { message, resolve, confirmLabel } })
    );
  });
}
