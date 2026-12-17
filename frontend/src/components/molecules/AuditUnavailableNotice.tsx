import Callout from '@/components/atoms/Callout'

interface AuditUnavailableNoticeProps {
  /* the server's reason, e.g. "Layanan AI sedang penuh…" */
  message: string
}

/* The AI wrote the draft but could not audit it: say so instead of showing a score of 0 */
export default function AuditUnavailableNotice({ message }: AuditUnavailableNoticeProps) {
  return (
    <Callout tone="red" icon="alert">
      {message} Draf tetap bisa disimpan. Setelah disimpan, jalankan <strong>Audit ulang</strong> di tab Dokumen &amp; Tanda
      Tangan. Sementara itu, hasil di bawah memakai pemeriksaan aturan lokal.
    </Callout>
  )
}
