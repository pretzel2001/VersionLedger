export function ErrorState({ message }: { message: string }) {
  return <div className="vl-alert-error">{message}</div>;
}
