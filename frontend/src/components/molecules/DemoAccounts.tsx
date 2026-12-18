import Select from "@/components/atoms/Select";
import { DEMO_PASSWORD, seedAccounts } from "@/data/auth";

interface DemoAccountsProps {
  value: string;
  onPick: (email: string, password: string) => void;
}

/* Pick a seed account by role first; its email and password then fill the login form */
export default function DemoAccounts({ value, onPick }: DemoAccountsProps) {
  const picked = seedAccounts.find((a) => a.email === value);
  return (
    <div className="grid gap-8 pb-20 border-b-[0.1rem] border-b-line [border-bottom-style:solid]">
      <label htmlFor="login-demo" className="text-[1.3rem] font-[500] uppercase">
        Coba akun demo
      </label>
      <Select
        id="login-demo"
        value={picked?.email ?? ""}
        placeholder="Pilih peran yang ingin dicoba"
        options={seedAccounts.map((a) => ({ value: a.email, label: a.label }))}
        onChange={(email) => onPick(email, DEMO_PASSWORD)}
        triggerClassName="min-h-54 border-[0.2rem] border-ink font-[500] text-[1.6rem] hover:border-ink"
      />
      <p className="text-[1.3rem] text-dim">
        {picked ? `${picked.note}. Email dan kata sandi sudah terisi, tinggal tekan Masuk.` : "Lewati ini kalau Anda sudah punya akun sendiri."}
      </p>
    </div>
  );
}
