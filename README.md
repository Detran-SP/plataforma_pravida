# Plataforma PRaVida — protótipo

Este projeto reúne a área interna de acompanhamento e a prévia do portal do município em uma aplicação local. Abra `index.html` no navegador. A tela inicial oferece **Visualização do município** e **Visualização interna**. Se o navegador impedir o armazenamento de arquivos locais, execute `python3 -m http.server 8000` nesta pasta e acesse `http://localhost:8000`.

## Protocolos publicados e estado inicial

Cinco protocolos fictícios de São Paulo, Campinas, Santos, Ribeirão Preto e São José dos Campos estão em `public-records.js`. Eles aparecem para qualquer pessoa que abra a aplicação, inclusive no GitHub Pages, com pontos no mapa e identificação de demonstração. Registros feitos no navegador continuam locais e, quando possuem o mesmo número PRV de um protocolo publicado, prevalecem naquele navegador. Alterações feitas na página não são sincronizadas com o repositório. Os antigos registros de demonstração e rascunhos são removidos do armazenamento local ao abrir esta versão; os arquivos vinculados à versão anterior são excluídos do IndexedDB. As alterações feitas no **Editor do formulário** permanecem neste navegador.

A lista de municípios e seus limites no mapa são dados geográficos de referência, não registros de propostas. Não há conexão com a base original de protocolos SRV. O SRV é opcional nesta demonstração; quando informado, seu formato (`SRV` seguido de números) e a duplicidade são verificados neste navegador. Envios sem SRV podem ser consultados pelo registro PRV do comprovante.

## Formulário e prévia do município

Na tela inicial, **Visualização do município** abre um menu com **Preencher novo formulário** e **Consultar andamento**. A opção de consulta solicita o número SRV completo ou, para envios sem SRV, o registro PRV do comprovante. **Visualização interna** abre a visão geral, com acesso a monitoramento e prévia do formulário. O botão **Tela inicial** permite retornar à escolha entre os dois ambientes.

**Prévia do formulário**, no menu interno, e **Preencher novo formulário**, no menu do município, abrem o mesmo formulário `#proposalForm` em `index.html`. Não existe uma cópia separada do formulário para o município. A aba **Editar formulário** está temporariamente fora do menu; configurações anteriores de perguntas continuam aplicadas e salvas no `localStorage` do navegador.

O fluxo tem quatro etapas. Para a apresentação, todos os campos podem ficar em branco; o registro PRV é gerado mesmo sem SRV ou município:

1. **Protocolo de origem:** informar o SRV do sistema original, se houver.
2. **Dados cadastrais:** município, prefeitura e responsáveis.
3. **Relatório preliminar da proposta:** intervenção, justificativa, localização, imagens, fotografias, checklist e confirmação de aderência. As seis categorias do checklist ficam recolhidas inicialmente e mostram a contagem de itens preenchidos; cada categoria pode ser aberta separadamente. Os itens gerados em `report-data.js` seguem `data/relatorio_preliminar.csv`.
4. **Documentos da manifestação de interesse:** ofício, arquivo de georreferenciamento quando disponível, arquivos adicionais e observações.

Após o envio, a aplicação gera um registro `PRV-ANO-NNNN` e apresenta um comprovante. **Minha ficha** mostra as respostas e eventuais pedidos de ajuste. A ficha usa a configuração atual das perguntas e todas as seções do relatório, inclusive o checklist recolhido por categoria; categorias com ajuste solicitado aparecem abertas. Respostas ausentes aparecem como **Não informado**.

Nas fichas, localização, documentos e histórico aparecem logo abaixo do nome do município. Na ficha municipal, os cartões de respostas fluem em duas colunas sem espaços entre linhas de alturas diferentes; identificação e relatório ocupam a largura total. Em telas estreitas, os cartões ficam em uma coluna. O histórico municipal exibe somente eventos públicos e o envio inicial. Os títulos visíveis do relatório não mostram a numeração do CSV.

## Área interna

**Visão geral** mostra indicadores, mapa e envios recentes. Cada formulário enviado entra no **Monitoramento** com a situação **Recebido**. A equipe pode buscar pelo SRV, registro PRV ou município, filtrar por situação e abrir a ficha completa.

Ao abrir o protocolo, a equipe vê todas as respostas, o checklist, a localização e os documentos. O botão **Analisar** muda a situação para **Em análise** e libera **Adicionar ajuste** em cada campo da ficha. Cada ajuste recebe uma instrução específica. No fim da página, **Salvar análise** guarda o trabalho interno; **Solicitar alterações ao município** exige ao menos um ajuste escrito, muda a situação para **Pendência** e publica as instruções na **Minha ficha** do município. Todos os ajustes solicitados são corrigidos diretamente nos campos destacados da ficha municipal, inclusive relatório, localização, protocolo SRV e documentos. O formulário completo é usado somente para registrar uma nova manifestação. Após o reenvio, o mesmo protocolo volta para **Em análise**. A automação da triagem será definida posteriormente.

## Dados e limites desta versão

Os protocolos publicados ficam no código; novos registros, rascunhos, análises e configuração do formulário ficam no `localStorage` deste navegador. Arquivos selecionados em **Documentos** ficam no `IndexedDB` local e não acompanham os protocolos publicados; para visitantes, aparecem apenas seus nomes. Arquivos do relatório preliminar registram apenas nomes, data e legenda quando aplicáveis. Não há servidor, autenticação, sincronização de alterações entre computadores, consulta ao SRV original nem envio de documentos para um serviço externo. A verificação de conteúdo, assinatura e modelo dos PDFs é manual nesta versão.

O mapa viário usa OpenStreetMap por meio do OpenFreeMap e precisa de internet para mostrar as ruas. Sem conexão, o mapa local ainda mostra os limites municipais. A geometria local é gerada por `generate_data.py`; se o CSV do relatório mudar, execute `python3 generate_report.py` para atualizar `report-data.js`.
