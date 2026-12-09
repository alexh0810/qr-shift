import { AlertCircle } from "lucide-react";

export function ErrorNotice({ message, className = "" }: { message: string; className?: string }) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-[14px] border border-[color:rgba(214,69,69,0.28)] bg-[color:rgba(214,69,69,0.08)] px-4 py-3 text-sm text-foreground ${className}`.trim()}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[color:#d64545]" />
      <p>{message}</p>
    </div>
  );
}
