/* Dados fictícios publicados com a aplicação para demonstrar o monitoramento. */
(() => {
  const examples = [
    {
      id: 'PRV-2026-9001', sourceNumber: 'SRV990001', city: 'São Paulo', ibge: '3550308',
      submittedAt: '2026-12-02T13:20:00.000Z', status: 'Recebido',
      scale: 'Cruzamento', interventionType: 'Cruzamento Compacto',
      interventionAddress: 'Avenida Paulista com Rua Augusta', reference: 'Travessias e conversões no entorno da interseção',
      latitude: '-23.561400', longitude: '-46.656500',
      justification: 'Exemplo fictício de requalificação de travessias e redução da distância de exposição dos pedestres.',
      reportAnswers: { report_18: 'Não', report_25: 'Proposta', report_26: 'Proposta', report_28: 'Proposta', report_31: 'Proposta', report_41: 'Proposta' }
    },
    {
      id: 'PRV-2026-9002', sourceNumber: 'SRV990002', city: 'Campinas', ibge: '3509502',
      submittedAt: '2026-12-03T14:10:00.000Z', status: 'Em análise',
      scale: 'Rua/Avenida', interventionType: 'Corredor Seguro',
      interventionAddress: 'Avenida Francisco Glicério', reference: 'Trecho central próximo à Praça da Catedral',
      latitude: '-22.905100', longitude: '-47.060300',
      justification: 'Exemplo fictício de organização das travessias e melhoria das condições de circulação no corredor.',
      reportAnswers: { report_18: 'Não', report_25: 'Proposta', report_27: 'Proposta', report_30: 'Proposta', report_34: 'Proposta', report_42: 'Proposta' }
    },
    {
      id: 'PRV-2026-9003', sourceNumber: 'SRV990003', city: 'Santos', ibge: '3548500',
      submittedAt: '2026-12-04T11:45:00.000Z', status: 'Pendência',
      scale: 'Cruzamento', interventionType: 'Cruzamento Compacto',
      interventionAddress: 'Avenida Ana Costa, região do Gonzaga', reference: 'Travessia junto ao eixo comercial',
      latitude: '-23.967000', longitude: '-46.331000',
      justification: 'Exemplo fictício de intervenção para melhorar a segurança da travessia.',
      reportAnswers: { report_18: 'Não', report_20: 'Proposta', report_25: 'Proposta', report_28: 'Proposta', report_32: 'Proposta' },
      correction: { fieldId: 'justification', label: 'Justifique a escolha do local e da intervenção', instruction: 'Detalhe o motivo da escolha do local e o resultado esperado para os pedestres. Exemplo de pedido de ajuste.' }
    },
    {
      id: 'PRV-2026-9004', sourceNumber: 'SRV990004', city: 'Ribeirão Preto', ibge: '3543402',
      submittedAt: '2026-12-05T12:30:00.000Z', status: 'Recebido',
      scale: 'Área/Bairro', interventionType: 'Área Calma',
      interventionAddress: 'Entorno da Avenida Nove de Julho', reference: 'Vias locais do entorno central',
      latitude: '-21.179000', longitude: '-47.811000',
      justification: 'Exemplo fictício de moderação de velocidade e melhoria da circulação a pé em vias locais.',
      reportAnswers: { report_18: 'Não', report_19: 'Proposta', report_22: 'Proposta', report_24: 'Proposta', report_29: 'Proposta', report_41: 'Proposta' }
    },
    {
      id: 'PRV-2026-9005', sourceNumber: 'SRV990005', city: 'São José dos Campos', ibge: '3549904',
      submittedAt: '2026-12-06T15:05:00.000Z', status: 'Recebido',
      scale: 'Rua/Avenida', interventionType: 'Corredor Seguro',
      interventionAddress: 'Avenida São João', reference: 'Trecho com circulação de pedestres e ciclistas',
      latitude: '-23.195000', longitude: '-45.891000',
      justification: 'Exemplo fictício de conexão cicloviária e melhoria da sinalização em corredor urbano.',
      reportAnswers: { report_18: 'Não', report_25: 'Proposta', report_28: 'Proposta', report_37: 'Proposta', report_38: 'Proposta', report_39: 'Proposta', report_42: 'Proposta' }
    }
  ];

  window.PRAVIDA_PUBLIC_RECORDS = examples.map(example => {
    const { scale, interventionType, interventionAddress, reference, latitude, longitude, justification, correction, ...record } = example;
    const fields = { city: record.ibge, ibge: record.ibge, component: 'C1: Vias Seguras', scale, interventionType, interventionAddress, reference, latitude, longitude, justification };
    const labels = { scale: 'Escala da intervenção', interventionType: 'Tipologia preliminar', interventionAddress: 'Endereço', reference: 'Referência', justification: 'Justifique a escolha do local e da intervenção' };
    const history = [{ date: record.submittedAt, title: 'Manifestação enviada pelo município', note: 'Registro fictício para demonstração da plataforma.', public: true }];
    if (record.status === 'Em análise') history.push({ date: '2026-12-07T13:00:00.000Z', title: 'Em análise', note: 'Análise iniciada neste exemplo.', public: false });
    if (correction) history.push({ date: '2026-12-08T13:00:00.000Z', title: 'Pendência', note: 'Exemplo de ajuste solicitado na ficha.', corrections: [correction], public: true });
    return {
      ...record,
      demo: true,
      component: 'C1: Vias Seguras', stage: 'Manifestação de interesse',
      fields,
      extraAnswers: {}, documents: [], documentFiles: {}, additionalFiles: [],
      formSnapshot: Object.entries(labels).map(([id, label]) => ({ id, label, section: '2', value: fields[id] })),
      review: correction ? { corrections: [correction] } : null,
      history
    };
  });
})();
