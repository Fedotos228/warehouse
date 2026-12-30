import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function Field({ label, name, ...props }: { label: string; name: string } & React.ComponentProps<"input">) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} className="h-10 bg-card" {...props} />
    </div>
  )
}
