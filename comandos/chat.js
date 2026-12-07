const fs = require("fs")
const path = require("path")
const { perguntarIA } = require("./iaLocal")

const ARQUIVO_MEMORIA = path.resolve(__dirname, "..", "database", "memoria.json")
const ARQUIVO_CONFIG = path.resolve(__dirname, "..", "iaConfig.json")
const ARQUIVO_CONHECIMENTO = path.resolve(__dirname, "..", "database", "conhecimento.json")
const PASTA_COMANDOS = path.resolve(__dirname, "..", "comandos")

function carregarJsonSeguro(caminho, padrao) {
    try {
        if (!fs.existsSync(caminho)) return padrao
        const raw = fs.readFileSync(caminho, "utf8")
        return raw.trim() === "" ? padrao : JSON.parse(raw)
    } catch {
        return padrao
    }
}

function salvarJsonSeguro(caminho, dados) {
    try {
        const dir = path.dirname(caminho)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(caminho, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR JSON:", err.message)
    }
}

function extrairTextoMensagem(msg) {
    return (
        msg?.message?.conversation ||
        msg?.message?.extendedTextMessage?.text ||
        msg?.message?.imageMessage?.caption ||
        msg?.message?.videoMessage?.caption ||
        ""
    )
}

function extrairPerguntaChat(msg, args, quartoArg) {
    if (Array.isArray(args) && args.length > 0) {
        const juncao = args.join(" ").trim()
        if (juncao) {
            return juncao.replace(/^\/chat\s*/i, "").trim()
        }
    }

    if (typeof args === "string" && args.trim()) {
        return args.replace(/^\/chat\s*/i, "").trim()
    }

    if (typeof quartoArg === "string" && quartoArg.trim()) {
        return quartoArg.replace(/^\/chat\s*/i, "").trim()
    }

    const bruto = extrairTextoMensagem(msg).trim()
    return bruto.replace(/^\/chat\s*/i, "").trim()
}

function resumirComandoAutomatico(nomeCmd, codigoFonte = "") {
    const base = nomeCmd.replace(/^\//, "").toLowerCase()
    const dicasConhecidas = {
        ping: "Testa se o bot está online e mede o tempo de resposta.",
        menu: "Exibe o menu principal de comandos do bot.",
        menurpg: "Mostra os comandos e opções do sistema de RPG.",
        menuadm: "Lista os comandos voltados para administradores de grupo.",
        menudono: "Lista os comandos restritos ao dono do bot.",
        minerar: "Minera itens/recursos e gera golds no RPG.",
        carteira: "Consulta o saldo de golds e itens do usuário.",
        loja: "Abre a loja de itens e melhorias do RPG.",
        comprarpicareta: "Compra ou melhora a picareta usada na mineração.",
        infopicareta: "Mostra informações e níveis das picaretas.",
        doargold: "Transfere golds para outro membro.",
        rankgold: "Exibe o ranking de quem tem mais golds.",
        perfil: "Mostra o perfil do usuário.",
        perfilrpg: "Exibe os status e progresso do usuário no RPG.",
        s: "Cria figurinha (sticker) a partir de imagem ou vídeo curto.",
        toimg: "Converte uma figurinha em imagem.",
        ban: "Remove um membro do grupo.",
        adv: "Aplica uma advertência a um membro.",
        veradv: "Consulta as advertências de um usuário.",
        onadv: "Ativa o sistema de advertências no grupo.",
        offadv: "Desativa o sistema de advertências no grupo.",
        mute: "Silencia um usuário no grupo por tempo determinado.",
        unmute: "Remove o silêncio de um usuário.",
        castigo: "Bloqueia o uso de comandos por um usuário no grupo.",
        bloqueio: "Bloqueia o uso de um comando específico no grupo.",
        desbloqueio: "Desbloqueia um comando que estava bloqueado no grupo.",
        antilink: "Ativa ou configura a remoção automática de links no grupo.",
        onpalavrao: "Ativa o filtro de palavras proibidas no grupo.",
        offpalavrao: "Desativa o filtro de palavras proibidas no grupo.",
        onbv: "Ativa a mensagem de boas-vindas para novos membros.",
        offbv: "Desativa a mensagem de boas-vindas no grupo.",
        promover: "Promove um membro a administrador do grupo.",
        rebaixar: "Remove o cargo de administrador de um membro.",
        check: "Faz uma verificação/brincadeira de porcentagem com o usuário.",
        ship: "Calcula compatibilidade/ship entre dois membros.",
        nick: "Gerencia opções de nick/identificação.",
        conselho: "Envia um conselho ou mensagem aleatória.",
        infobot: "Exibe informações gerais e status do bot.",
        infocmd: "Mostra detalhes sobre um comando específico.",
        limparbot: "Limpa caches em memória e arquivos temporários seguros sem perder dados ou conexão.",
        chat: "Conversa com a IA do bot sobre comandos, RPG e assuntos gerais."
    }

    if (dicasConhecidas[base]) {
        return dicasConhecidas[base]
    }

    if (/groupParticipantsUpdate/i.test(codigoFonte)) {
        return "Gerencia participantes do grupo."
    }
    if (/sticker|webp|createSticker/i.test(codigoFonte)) {
        return "Trabalha com figurinhas no WhatsApp."
    }

    return "Comando disponível no HutaoBot."
}

function coletarDetalhesComandos() {
    const listaDetalhada = []
    const nomesApenas = new Set()

    if (!fs.existsSync(PASTA_COMANDOS)) {
        return { nomes: [], catalogoTexto: "" }
    }

    for (const arquivo of fs.readdirSync(PASTA_COMANDOS)) {
        if (!arquivo.endsWith(".js")) continue
        if (arquivo.toLowerCase() === "ialocal.js") continue

        try {
            const caminhoCompleto = path.join(PASTA_COMANDOS, arquivo)
            const modulo = require(caminhoCompleto)
            if (!modulo || typeof modulo.executar !== "function") continue

            const base = arquivo.replace(/\.js$/i, "").toLowerCase()
            const nomeBruto = String(modulo.nome || base).trim().toLowerCase()
            const nomeFormatado = nomeBruto.startsWith("/") ? nomeBruto : `/${nomeBruto}`

            if (nomesApenas.has(nomeFormatado)) continue
            nomesApenas.add(nomeFormatado)

            let codigoFonte = ""
            try {
                codigoFonte = fs.readFileSync(caminhoCompleto, "utf8")
            } catch {}

            const descricao = (typeof modulo.descricao === "string" && modulo.descricao.trim())
                ? modulo.descricao.trim()
                : resumirComandoAutomatico(nomeFormatado, codigoFonte)

            listaDetalhada.push(`${nomeFormatado}: ${descricao}`)
        } catch {}
    }

    listaDetalhada.sort()
    return {
        nomes: Array.from(nomesApenas).sort(),
        catalogoTexto: listaDetalhada.join("\n")
    }
}

function respostaFallbackOffline(texto, dadosUsuario, comandosInfo, configIA) {
    const t = texto.toLowerCase().trim()
    const nomeBot = configIA?.nome || "HutaoBot"

    // Se perguntar sobre algum comando específico da lista
    const mencaoCmd = t.match(/\/([a-z0-9çãõáéíóú]+)/i)
    if (mencaoCmd) {
        const alvo = `/${mencaoCmd[1].toLowerCase()}`
        const linha = comandosInfo.catalogoTexto
            .split("\n")
            .find(l => l.toLowerCase().startsWith(`${alvo}:`))
        if (linha) {
            return `📌 *${linha}*\n\n_(Modo local ativo pois o Ollama não respondeu agora)_`
        }
    }

    if (/^(oi|olá|ola|eae|opa|salve|bom dia|boa tarde|boa noite|fala|hey)\b/i.test(t)) {
        return `Olá${dadosUsuario?.nome ? `, *${dadosUsuario.nome}*` : ""}! 😄 Estou online no *${nomeBot}*. *(Obs.: a IA principal do Ollama está offline no momento, mas posso ajudar com comandos e informações do bot!)*`
    }

    if (/quem [ée] voc[êe]|qual seu nome|como voc[êe] se chama/i.test(t)) {
        return `🤖 Eu sou o *${nomeBot}*, assistente do grupo! Tenho *${comandosInfo.nomes.length}* comandos ativos.`
    }

    return `⚠️ A IA local (Ollama) não respondeu agora.\n\n• Verifique se o *Ollama* está aberto no PC.\n• Você ainda pode usar */menu*, */menurpg*, */infocmd* ou perguntar */chat quantos comandos você tem?*.`
}

function verificarAtalhoLocal(texto, dadosUsuario, comandosInfo) {
    const t = texto.toLowerCase().trim()

    const pediuContagem =
        /quantos\s+comandos/i.test(t) ||
        /total\s+de\s+comandos/i.test(t) ||
        /quais\s+(s[ãa]o\s+os\s+)?comandos/i.test(t) ||
        /lista\s+de\s+comandos/i.test(t)

    if (pediuContagem && t.length <= 60) {
        if (comandosInfo.nomes.length === 0) {
            return "Não encontrei comandos carregados na pasta no momento."
        }

        return (
`📊 Atualmente eu tenho *${comandosInfo.nomes.length} comandos* ativos!

📋 *Lista completa:*
${comandosInfo.nomes.join(", ")}

💡 Pergunte por exemplo: */chat o que faz o comando /castigo?*`
        )
    }

    const conhecimento = carregarJsonSeguro(ARQUIVO_CONHECIMENTO, {})
    if (conhecimento && typeof conhecimento.perguntas === "object") {
        for (const chave in conhecimento.perguntas) {
            if (chave && t.includes(chave.toLowerCase())) {
                return conhecimento.perguntas[chave]
            }
        }
    }

    if (t === "você me conhece?" || t === "voce me conhece?" || t === "me conhece?") {
        if (dadosUsuario?.nome) {
            return `Claro 😄 Você me disse que seu nome é *${dadosUsuario.nome}*.`
        }
        return "Ainda não sei seu nome! Você pode me ensinar usando:\n*/chat meu nome é SeuNome*"
    }

    return null
}

module.exports = {
    nome: "chat",
    descricao: "Conversa com a IA local do bot sobre comandos, sistemas do HutaoBot e assuntos gerais.",

    executar: async (sock, msg, args, quartoArg) => {
        const jid = msg.key.remoteJid
        const texto = extrairPerguntaChat(msg, args, quartoArg)

        if (!texto) {
            return sock.sendMessage(jid, {
                text:
`🤖 *Assistente HutaoBot*

Mande sua pergunta após o comando!
*Exemplos:*
• /chat quantos comandos você tem?
• /chat o que faz o comando /minerar?
• /chat me explica como funciona o sistema solar
• /chat meu nome é Kauã`
            }, { quoted: msg })
        }

        const usuario =
            msg.key.participantAlt ||
            msg.key.participant ||
            msg.key.remoteJid

        const memoria = carregarJsonSeguro(ARQUIVO_MEMORIA, {})
        if (!memoria[usuario] || typeof memoria[usuario] !== "object") {
            memoria[usuario] = { nome: null, historico: [] }
        }
        if (!Array.isArray(memoria[usuario].historico)) {
            memoria[usuario].historico = []
        }

        // Aprender ou trocar nome (aceita "meu nome é/e ..." e "troca/muda meu nome para ...")
        const matchNome = texto.match(/^(?:meu\s+nome\s+[éee]|(?:troca|trocar|muda|mudar|altera|alterar)\s+(?:o\s+)?meu\s+nome\s+(?:para|pra))\s+(.+)$/i)
        if (matchNome && matchNome[1]?.trim()) {
            const nome = matchNome[1].trim()
            memoria[usuario].nome = nome
            salvarJsonSeguro(ARQUIVO_MEMORIA, memoria)

            return sock.sendMessage(jid, {
                text: `😄 Beleza, *${nome}*! Vou lembrar do seu nome nas nossas próximas conversas.`
            }, { quoted: msg })
        }

        // Recuperar nome
        if (/^qual\s+([ée]\s+o\s+|o\s+|[ée]\s+)?meu\s+nome\??$/i.test(texto)) {
            const nome = memoria[usuario]?.nome
            if (!nome) {
                return sock.sendMessage(jid, {
                    text: "🤔 Você ainda não me disse seu nome.\n\nExemplo:\n*/chat meu nome é Kauã*"
                }, { quoted: msg })
            }
            return sock.sendMessage(jid, {
                text: `😄 Seu nome é *${nome}*.`
            }, { quoted: msg })
        }

        // Limpar histórico próprio
        if (/^(limpar|esquecer)\s+(conversa|mem[óo]ria|hist[óo]rico)$/i.test(texto)) {
            memoria[usuario].historico = []
            salvarJsonSeguro(ARQUIVO_MEMORIA, memoria)
            return sock.sendMessage(jid, {
                text: "🧹 Histórico da nossa conversa limpo com sucesso!"
            }, { quoted: msg })
        }

        const configIA = carregarJsonSeguro(ARQUIVO_CONFIG, {
            nome: "HutaoBot",
            personalidade: "amigável, divertida, prestativa e inteligente",
            criador: "Kauã",
            versao: "2.0",
            descricaoSistema: ""
        })

        const comandosInfo = coletarDetalhesComandos()
        let resposta = verificarAtalhoLocal(texto, memoria[usuario], comandosInfo)

        if (resposta === null) {
            try {
                await sock.sendMessage(jid, { react: { text: "🧠", key: msg.key } })
            } catch {}

            const contextoCombinado = [
                configIA.descricaoSistema || "",
                comandosInfo.catalogoTexto ? `Catálogo de comandos:\n${comandosInfo.catalogoTexto}` : ""
            ].filter(Boolean).join("\n\n")

            resposta = await perguntarIA(texto, {
                nomeBot: configIA.nome,
                personalidade: configIA.personalidade,
                criador: configIA.criador,
                versao: configIA.versao,
                descricaoSistema: contextoCombinado,
                totalComandos: comandosInfo.nomes.length,
                listaComandos: comandosInfo.nomes.join(", "),
                nomeUsuario: memoria[usuario]?.nome || "",
                historico: memoria[usuario].historico
            })

            if (!resposta) {
                resposta = respostaFallbackOffline(texto, memoria[usuario], comandosInfo, configIA)
            } else {
                memoria[usuario].historico.push(
                    { papel: "usuario", texto },
                    { papel: "bot", texto: resposta.slice(0, 600) }
                )
                if (memoria[usuario].historico.length > 6) {
                    memoria[usuario].historico = memoria[usuario].historico.slice(-6)
                }
                salvarJsonSeguro(ARQUIVO_MEMORIA, memoria)
            }
        }

        await sock.sendMessage(jid, {
            text:
`🤖 *Assistente ${configIA.nome || "HutaoBot"}*

${resposta}

— _${configIA.nome || "HutaoBot"}_`
        }, { quoted: msg })
    }
}