import Btn from "@/components/atoms/Btn";
import SourceBadge from "@/components/atoms/SourceBadge";
import VersionSelect from "@/components/molecules/VersionSelect";
import DraftEditBody from "@/components/organisms/DraftEditBody";
import ClauseVersionList from "@/components/molecules/ClauseVersionList";
import Panel from "@/components/molecules/Panel";
import type { useDraftEditor } from "@/hooks/use-draft-editor";
import type { DContract } from "@/interfaces/db";
import { downloadVersion } from "@/lib/dash/download-version";
import { fmtDateTime } from "@/lib/dates/fmt-date-time";

interface DraftVersionPanelProps {
  c: DContract;
  editor: ReturnType<typeof useDraftEditor>;
  canEdit: boolean;
  revising: boolean;
}

export default function DraftVersionPanel({
  c,
  editor: e,
  canEdit,
  revising,
}: DraftVersionPanelProps) {
  const { ver, latest, editing } = e;
  const desc = editing
    ? revising
      ? "Setelah dikirim ulang, pihak kedua meninjau lagi isi yang baru."
      : "Perubahan langsung diperiksa ulang oleh AI."
    : `Dibuat ${fmtDateTime(ver.at)}${ver.note ? `, ${ver.note}` : ""}`;

  return (
    <Panel
      title={editing ? "Mengubah pasal" : ver.no === latest.no ? "Isi terbaru" : `Isi sebelumnya (${ver.no})`}
      desc={desc}
      action={
        editing ? (
          // save and cancel also at the top, so a long list of clauses never hides them
          <div className="items-center flex flex-wrap gap-10">
            <Btn small onClick={e.save} disabled={e.saving}>
              {e.saving ? "Menyimpan..." : revising ? "Kirim ulang ke pihak kedua" : "Simpan perubahan"}
            </Btn>
            <Btn small variant="ghost" onClick={e.cancel}>
              Batal
            </Btn>
          </div>
        ) : (
          <div className="items-center flex flex-wrap gap-10">
            <SourceBadge source={ver.source} />
            {c.versions.length > 1 && (
              <VersionSelect
                versions={c.versions}
                value={ver.no}
                latestNo={latest.no}
                onChange={e.setVerNo}
              />
            )}
            <Btn
              small
              variant="ghost"
              icon="doc"
              onClick={() => downloadVersion(c, ver)}
            >
              Unduh
            </Btn>
            {canEdit && (
              <Btn small icon="sign" onClick={() => e.start()}>
                Ubah pasal
              </Btn>
            )}
          </div>
        )
      }
    >
      {editing ? (
        <DraftEditBody c={c} editor={e} revising={revising} />
      ) : (
        <ClauseVersionList version={ver} previous={e.prev} />
      )}
    </Panel>
  );
}
