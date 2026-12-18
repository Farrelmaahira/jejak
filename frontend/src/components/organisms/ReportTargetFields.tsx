import Select from "@/components/atoms/Select";
import ErrorText from "@/components/atoms/ErrorText";
import FormField from "@/components/molecules/FormField";
import { reportCategories } from "@/data/report-form";
import type { useBuatLaporan } from "@/hooks/use-buat-laporan";

interface ReportTargetFieldsProps {
  report: ReturnType<typeof useBuatLaporan>;
}

/* Which published contract, what kind of irregularity and which clause the citizen reports */
export default function ReportTargetFields({ report: r }: ReportTargetFieldsProps) {
  const { contract, contracts, detail, fields, errors, tried } = r;
  const shown = (field: keyof typeof errors) => (tried ? errors[field] : "");
  return (
    <>
      <FormField label="Kontrak yang dilaporkan" className="w-full">
        <Select value={contract?.code ?? ""} options={contracts.map((c) => ({ value: c.code, label: `${c.code}, ${c.title}` }))} onChange={(v) => r.pickContract(v)} />
      </FormField>
      <div className="w-full grid gap-16 md:grid-cols-[repeat(2,minmax(0,1fr))]">
        <FormField
          label="Apa yang janggal?"
          error={shown("category")}
          className="w-full"
        >
          <Select value={fields.category} placeholder="Pilih jenis kejanggalan" options={reportCategories.map((c) => c.title)} onChange={(v) => r.set({ category: v })} />
        </FormField>
        <FormField
          label="Pasal yang tidak sesuai"
          error={shown("clause")}
          className="w-full"
        >
          <Select value={fields.clause} disabled={!detail?.ok} placeholder={!detail ? "Memuat pasal…" : detail.ok ? "Pilih pasal" : "Pasal gagal dimuat"} options={(contract?.clauses ?? []).map((cl, i) => ({ value: cl.title, label: `Pasal ${i + 1}. ${cl.title}` }))} onChange={(v) => r.set({ clause: v })} />
          {detail?.ok === false && (
            <ErrorText role="alert">{detail.error}</ErrorText>
          )}
        </FormField>
      </div>
    </>
  );
}
