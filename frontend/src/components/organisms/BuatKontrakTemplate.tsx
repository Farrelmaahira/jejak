'use client'

import Btn from '@/components/atoms/Btn'
import ErrorText from '@/components/atoms/ErrorText'
import FormAlert from '@/components/atoms/FormAlert'
import AiControls from '@/components/molecules/AiControls'
import ConfirmDialog from '@/components/molecules/ConfirmDialog'
import NotAllowed from '@/components/molecules/NotAllowed'
import PageHead from '@/components/molecules/PageHead'
import Panel from '@/components/molecules/Panel'
import WizardSteps from '@/components/molecules/WizardSteps'
import BuatKontrakDraf from '@/components/organisms/BuatKontrakDraf'
import BuatKontrakSurat from '@/components/organisms/BuatKontrakSurat'
import BuatKontrakFooter from '@/components/organisms/BuatKontrakFooter'
import BuatKontrakJawaban from '@/components/organisms/BuatKontrakJawaban'
import BuatKontrakJenis from '@/components/organisms/BuatKontrakJenis'
import BuatKontrakJejak from '@/components/organisms/BuatKontrakJejak'
import BuatKontrakPihak from '@/components/organisms/BuatKontrakPihak'
import { useBuatKontrak } from '@/hooks/use-buat-kontrak'
import { buatKontrakSteps } from '@/data/dash'
import { partyWithEmail } from '@/lib/master/party-label'
import { contractHref } from '@/lib/dash/contract-href'

export default function BuatKontrakTemplate() {
  const w = useBuatKontrak()
  const { step, t, template, draft } = w
  if (w.role.role !== 'perangkat_desa') return <NotAllowed />

  return (
    <>
      <PageHead label="Buat kontrak" title="Kontrak baru" desc="Jawab beberapa pertanyaan sederhana. JEJAK menyusun drafnya dan memeriksa dengan AI sebelum dikirim." />
      <WizardSteps steps={buatKontrakSteps} current={step} />
      <Panel className="gap-24 p-24">
        {step === 0 && <BuatKontrakJenis template={template} onPick={w.pickTemplate} />}
        {step === 1 && t && <BuatKontrakPihak info={t} choices={w.choices} partyId={w.partyId} onPick={w.setPartyId} />}
        {step === 2 && t && template && <BuatKontrakJawaban info={t} template={template} answers={w.answers} valueText={w.valueText} errors={w.errors} regionId={w.regionId} onChange={w.setAnswer} onValue={w.setValue} />}
        {step === 3 && t && template && <BuatKontrakDraf info={t} template={template} draft={draft} onRetry={draft.draftWithAI} onManual={w.writeManual} preview={<BuatKontrakSurat compact template={template} answers={w.answers} clauses={draft.clauses} villageId={w.role.villageId!} partyId={w.partyId} date={w.letterDate} onAlign={(perataan) => w.setAnswer({ format: { perataan } })} />} />}
        {w.reviewing && t && template && draft.audit && (
          <BuatKontrakJejak info={t} template={template} partyName={w.party?.name} partyId={w.partyId} villageId={w.role.villageId!} answers={w.answers} clauses={draft.clauses} audit={draft.audit} critical={draft.critical} letterDate={w.letterDate} />
        )}
        {step === 2 && <AiControls ai={w.ai} model={w.aiModel} onModel={w.setAiModel} />}
        {/* the last chance to see who receives it: two accounts can share a business name */}
        {w.reviewing && w.party && (
          <p className="bg-soft rounded-[1.2rem] text-[1.5rem] leading-[1.5] py-12 px-16 [&_strong]:font-[450]">
            Akan dikirim ke: <strong>{partyWithEmail(w.party)}</strong>
          </p>
        )}
        {w.errors.step && <ErrorText as="p">{w.errors.step}</ErrorText>}
        {w.fin.failed ? (
          <div className="grid gap-12 justify-items-start">
            <FormAlert>{w.fin.failed.message}</FormAlert>
            {w.fin.failed.code && <Btn to={contractHref({ code: w.fin.failed.code }, 'draf')}>Buka draf</Btn>}
          </div>
        ) : (
          <BuatKontrakFooter
            step={step}
            busy={w.fin.busy}
            // while a failed draft waits to be retried the user may go back, which cancels it
            thinking={draft.thinking && !draft.wait}
            loadingTemplate={draft.loadingTemplate}
            canNext={!draft.thinking && !(step === 3 && (draft.error || !draft.audit))}
            onBack={w.back}
            onNext={w.next}
            onManual={w.writeManual}
            onFinish={(send) => (send ? w.send() : void w.fin.finish(false))}
          />
        )}
      </Panel>
      <ConfirmDialog
        open={w.asking}
        title={`Kirim tanpa mengikuti ${draft.critical} saran AI?`}
        text="AI hanya memberi saran. Kontrak tetap sah dikirim, dan pilihan Anda dicatat."
        confirmLabel="Ya, kirim"
        cancelLabel="Lihat saran dulu"
        onConfirm={w.sendAnyway}
        onCancel={w.cancelAsk}
      />
    </>
  )
}
