// src/components/qg/qgPdfActions.tsx

import { MAPA_QUESTIONS } from './qgConstants';
import { emitQgToast } from './qgHelpers';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function downloadFormularioPdf(form: any): Promise<void> {
  emitQgToast('Gerando PDF do Formulário...');
  const { pdf } = await import('@react-pdf/renderer');
  const FormularioPDF = (await import('@/components/pdf/FormularioPDF')).default;
  const clientName = form.dados_completos?.Nome || form.dados_completos?.nome || form.Nome || 'Cliente';
  const doc = <FormularioPDF formType={form.tipo} clientName={clientName} dadosCompletos={form.dados_completos} />;
  const blob = await pdf(doc).toBlob();
  triggerBlobDownload(blob, `Orcamento_${String(clientName).replace(/\s+/g, '_')}.pdf`);
  emitQgToast('PDF exportado com sucesso!');
}

export async function downloadMapaPdf(mapaData: any): Promise<void> {
  emitQgToast('Gerando PDF do Raio-X...');
  const { pdf } = await import('@react-pdf/renderer');
  const FormularioPDF = (await import('@/components/pdf/FormularioPDF')).default;
  const clientName = mapaData.nome_cliente || mapaData.nome || mapaData.Nome || mapaData.nome_marca || 'Cliente';

  const mappedData: Record<string, string> = {
    'Nome do Cliente': clientName,
    WhatsApp: mapaData.whatsapp || mapaData.WhatsApp,
    'E-mail': mapaData.email || mapaData.Email,
    Instagram: mapaData.instagram || mapaData.Instagram,
    'Score Geral': mapaData.score_geral || mapaData.dados_completos?.Score_Geral,
    'Dimensão Gargalo': mapaData.dimensao_gargalo || mapaData.dados_completos?.Dimensao_Gargalo,
  };

  const rawDados = mapaData.dados_completos || mapaData || {};
  for (const [key, value] of Object.entries(rawDados)) {
    const qKey = key.toUpperCase();
    if (MAPA_QUESTIONS[qKey]) {
      const answerLetter = String(value).toUpperCase();
      mappedData[MAPA_QUESTIONS[qKey].q] = MAPA_QUESTIONS[qKey][answerLetter as 'A' | 'B' | 'C'] || answerLetter;
    }
  }

  const doc = (
    <FormularioPDF
      formType="Raio-X Instagram"
      clientName={clientName}
      dadosCompletos={mappedData}
      customCoverTitle="Raio X"
      customHeaderTitle="Raio X"
    />
  );
  const blob = await pdf(doc).toBlob();
  triggerBlobDownload(blob, `RaioX_${String(clientName).replace(/\s+/g, '_')}.pdf`);
  emitQgToast('PDF exportado com sucesso!');
}

export async function downloadBriefingPdf(brief: any): Promise<void> {
  emitQgToast('Gerando PDF do Briefing...');
  const { pdf } = await import('@react-pdf/renderer');
  const clientName = brief.profiles?.nome || brief.answers?.Nome_Cliente || brief.answers?.Nome || 'Cliente';

  let doc;
  if (brief.briefing_type === 'INSTA') {
    const InstagramBriefingPDF = (await import('@/components/pdf/InstagramBriefingPDF')).default;
    doc = <InstagramBriefingPDF data={brief} clientName={clientName} />;
  } else {
    const BriefingPDF = (await import('@/components/pdf/BriefingPDF')).default;
    const clientBriefing = brief.answers || brief;
    doc = <BriefingPDF clientBriefing={clientBriefing} projectName={clientName} />;
  }

  const blob = await pdf(doc).toBlob();
  triggerBlobDownload(blob, `Briefing_${String(clientName).replace(/\s+/g, '_')}.pdf`);
  emitQgToast('PDF de Briefing exportado com sucesso!');
}
