"use client";

import { useState } from "react";
import Btn from "@/components/atoms/Btn";
import FormAlert from "@/components/atoms/FormAlert";
import Hint from "@/components/atoms/Hint";
import Locked from "@/components/atoms/Locked";
import CitizenView from "@/components/molecules/CitizenView";
import DocumentDialog from "@/components/molecules/DocumentDialog";
import SkeletonLines from "@/components/molecules/SkeletonLines";
import Panel from "@/components/molecules/Panel";
import PublicationNotice from "@/components/molecules/PublicationNotice";
import RedactionReport from "@/components/molecules/RedactionReport";
import LetterPreview from "@/components/organisms/LetterPreviewLazy";
import PublishEditor from "@/components/organisms/PublishEditor";
import { usePublicContract } from "@/hooks/use-public-contract";
import { usePublication } from "@/hooks/use-publication";
import type { DContract } from '@/interfaces/db'
import type { Session } from '@/interfaces/auth'

interface PublikasiSectionProps {
  c: DContract
  session: Session
}

export default function PublikasiSection({ c, session }: PublikasiSectionProps) {
  const pub = usePublication(c, session);
  const isDesa = session.role.role === "perangkat_desa";
  const sealed = c.seals.length > 0;
  const [docOpen, setDocOpen] = useState(false);
  // the same public detail the /lacak portal shows, fetched only while the dialog is open
  const doc = usePublicContract(docOpen ? (pub.published?.contractId ?? c.apiId) : undefined);

  return (
    <div className="items-start grid gap-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
      <Panel title="Publikasi ke portal warga" desc="Warga bisa mencari kontrak dengan kode atau hash, memeriksa keaslian, dan mengirim laporan.">
        {c.publication && <PublicationNotice code={c.code} at={c.publication.at} />}
        {(pub.published || (c.publication && c.apiId)) && <RedactionReport published={pub.published} onView={() => setDocOpen(true)} />}
        {!sealed ? (
          <Locked text="Segel dokumen terlebih dahulu. Hanya dokumen tersegel yang bisa dipublikasikan." />
        ) : !isDesa ? (
          !c.publication && <Hint>Belum dipublikasikan oleh desa.</Hint>
        ) : pub.editing ? (
          <PublishEditor c={c} pub={pub} />
        ) : (
          <Btn variant="ghost" onClick={() => pub.setEditing(true)}>Ubah bagian yang tampil</Btn>
        )}
      </Panel>
      <CitizenView shown={c.publication ? c.publication.fields : pub.fields} />
      {docOpen && (
        <DocumentDialog
          title={`Dokumen publik ${c.code}`}
          onClose={() => setDocOpen(false)}
          actions={doc?.ok && (
            <Btn small icon="doc" onClick={() => window.print()}>
              Cetak / simpan PDF
            </Btn>
          )}
        >
          {!doc ? (
            <div className="bg-white rounded-[1.6rem] p-24 w-full"><SkeletonLines label="Memuat dokumen publik" lines={6} /></div>
          ) : doc.ok ? (
            <LetterPreview title={doc.data.title} code={doc.data.code} village={doc.data.village} second={doc.data.second} clauses={doc.data.clauses} signatures={doc.data.signatures ?? {}} hash={doc.data.hash} kop={doc.data.kop} align={doc.data.align} paper />
          ) : (
            <div className="bg-white rounded-[1.6rem] p-24 w-full"><FormAlert>{doc.error}</FormAlert></div>
          )}
        </DocumentDialog>
      )}
    </div>
  );
}
