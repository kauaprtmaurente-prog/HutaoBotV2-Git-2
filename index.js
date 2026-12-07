const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    Browsers
} = require("@whiskeysockets/baileys")

const { Boom } = require("@hapi/boom")
const P = require("pino")
const qrcode = require("qrcode-terminal")
const fs = require("fs")
const path = require("path")

// Momento em que o bot iniciou
const inicioBot = Date.now()

// Grupos que já receberam o aviso
const gruposAvisados = new Set()
global.gruposAvisados = gruposAvisados

// Controle de reconexão e erro 405
let reconexaoAgendada = null
let tentativas405 = 0
const MAX_TENTATIVAS_405 = 5

function agendarReconexao(fn, delayMs) {
    if (reconexaoAgendada) {
        clearTimeout(reconexaoAgendada)
        reconexaoAgendada = null
    }
    reconexaoAgendada = setTimeout(() => {
        reconexaoAgendada = null
        fn()
    }, delayMs)
}

async function iniciarBot() {

    const { state, saveCreds } =
        await useMultiFileAuthState("./auth")

    let versaoWA
    try {
        const latest = await fetchLatestBaileysVersion()
        versaoWA = latest.version
    } catch {
        versaoWA = undefined
    }

    const sock = makeWASocket({
        auth: state,
        version: versaoWA,
        browser: Browsers.ubuntu("Chrome"),
        logger: P({ level: "silent" })
    })

    sock.ev.on("creds.update", saveCreds)

    sock.ev.on("connection.update",
        ({ connection, qr, lastDisconnect }) => {

        if (qr) {

            console.log("\n📱 ESCANEIE O QR CODE:\n")

            qrcode.generate(qr, {
                small: true
            })

        }

        if (connection === "open") {

            tentativas405 = 0
            console.log("✅ HutaoBot conectado!")

        }

        if (connection === "close") {

            const statusCode =
                lastDisconnect?.error instanceof Boom
                    ? lastDisconnect.error.output?.statusCode
                    : lastDisconnect?.error?.output?.statusCode

            const foiDesconectadoExternamente =
                statusCode === DisconnectReason.loggedOut

            if (foiDesconectadoExternamente) {

                tentativas405 = 0
                console.log(
                    "⚠️ Sessão encerrada ou removida como dispositivo externo no WhatsApp!"
                )
                console.log(
                    "🧹 Limpando sessão antiga de ./auth para gerar um novo QR Code..."
                )

                try {
                    if (fs.existsSync("./auth")) {
                        for (const item of fs.readdirSync("./auth")) {
                            fs.rmSync(path.join("./auth", item), {
                                recursive: true,
                                force: true
                            })
                        }
                    }
                } catch (errLimpeza) {
                    console.log("Erro ao limpar ./auth:", errLimpeza)
                }

                console.log(
                    "📲 Reconectando em 5s para exibir o novo QR Code..."
                )

                agendarReconexao(() => {
                    iniciarBot()
                }, 5000)

                return

            }

            if (statusCode === 405) {

                tentativas405++
                console.log(
                    `⛔ Conexão rejeitada (código 405) [tentativa ${tentativas405}/${MAX_TENTATIVAS_405}]. Possível versão do WhatsApp desatualizada ou bloqueio temporário de pareamento.`
                )

                if (tentativas405 >= MAX_TENTATIVAS_405) {
                    console.log(
                        "🛑 Limite de tentativas do código 405 atingido para evitar bloqueio maior. Aguarde alguns minutos e rode 'node index.js' manualmente."
                    )
                    return
                }

                const espera405Ms = Math.min(60000, 12000 * tentativas405)
                console.log(
                    `🔄 Tentando novamente em ${Math.floor(espera405Ms / 1000)}s...`
                )

                agendarReconexao(() => {
                    iniciarBot()
                }, espera405Ms)

                return

            }

            console.log(
                `🔄 Reconectando... (motivo/código: ${statusCode || "desconhecido"})`
            )

            agendarReconexao(() => {
                iniciarBot()
            }, 5000)

        }

    })

    const cooldownUsuarios = new Map()
    const TEMPO_COOLDOWN_MS = 2500
    const historicoRajada = new Map()
    const JANELA_RAJADA_MS = 5000
    const MAX_MSG_JANELA = 6

    global.cooldownUsuarios = cooldownUsuarios
    global.historicoRajada = historicoRajada

    const {
        limparTextoBase,
        resolverComando
    } = require("./database/interpretadorComandos")

    const pastaComandos = path.join(__dirname, "comandos")
    const mapaComandos = new Map()

    if (fs.existsSync(pastaComandos)) {
        for (const arquivo of fs.readdirSync(pastaComandos)) {
            if (!arquivo.endsWith(".js")) continue

            try {
                const modulo = require(path.join(pastaComandos, arquivo))
                if (!modulo || typeof modulo.executar !== "function") continue

                const nomeBaseArquivo = arquivo.replace(/\.js$/i, "").toLowerCase()
                const nomeOficial = String(modulo.nome || nomeBaseArquivo).toLowerCase().trim()

                mapaComandos.set(nomeOficial, modulo)
                mapaComandos.set(nomeBaseArquivo, modulo)

                const semAcento = limparTextoBase(nomeOficial).replace(/[^a-z0-9]/g, "")
                if (semAcento && !mapaComandos.has(semAcento)) {
                    mapaComandos.set(semAcento, modulo)
                }
            } catch (errLoad) {
                console.log(`ERRO AO CARREGAR COMANDO ${arquivo}:`, errLoad)
            }
        }
    }

    const comandosOficiais = Array.from(mapaComandos.keys())
    const comandosExistentes = Array.from(
        new Set(
            Array.from(mapaComandos.values()).map(m =>
                String(m?.nome || "").startsWith("/")
                    ? String(m.nome)
                    : `/${String(m?.nome || "")}`
            )
        )
    )

    sock.ev.on("messages.upsert",
        async ({ messages }) => {

        if (!Array.isArray(messages) || messages.length === 0) return

        const msg = messages[0]

        if (!msg || !msg.key || !msg.key.remoteJid) return

        const jid = msg.key.remoteJid

        const tempoMensagem =
            Number(msg.messageTimestamp) * 1000

        if (tempoMensagem < inicioBot) {

            if (
                jid.endsWith("@g.us") &&
                !gruposAvisados.has(jid)
            ) {

                gruposAvisados.add(jid)

                try {

                    await sock.sendMessage(jid, {
                        text:
`🤖 Eu estava offline quando essas mensagens foram enviadas.

✅ Agora estou online novamente!`
                    })

                } catch {}

            }

            return
        }

        if (!msg?.message) return

        // Ignora mensagens do próprio bot
        if (msg.key.fromMe) return

        const idSeguranca = msg.key.participantAlt || msg.key.participant || jid
        const agoraSeg = Date.now()
        const registros = (historicoRajada.get(idSeguranca) || []).filter(t => (agoraSeg - t) < JANELA_RAJADA_MS)
        registros.push(agoraSeg)
        historicoRajada.set(idSeguranca, registros)

        if (registros.length > MAX_MSG_JANELA) {
            return
        }

        const { registrarNomeMensagem } = require("./database/nomesHelper")
        registrarNomeMensagem(msg)

        // Limpa entradas antigas do cooldown de tempos em tempos para não acumular memória
        if (cooldownUsuarios.size > 500) {
            const limiteLimpeza = Date.now() - (TEMPO_COOLDOWN_MS * 4)
            for (const [chave, horario] of cooldownUsuarios.entries()) {
                if (horario < limiteLimpeza) {
                    cooldownUsuarios.delete(chave)
                }
            }
        }

        // ==========================
        // FISCALIZAÇÃO ANTILINK
        // ==========================
        if (jid.endsWith("@g.us")) {
            try {
                const { antilinkEstaAtivo, contemLink } = require("./database/antilinkHelper")

                const textoMsg =
                    msg.message?.conversation ||
                    msg.message?.extendedTextMessage?.text ||
                    msg.message?.extendedTextMessage?.matchedText ||
                    msg.message?.extendedTextMessage?.canonicalUrl ||
                    msg.message?.imageMessage?.caption ||
                    msg.message?.videoMessage?.caption ||
                    ""

                if (antilinkEstaAtivo(jid) && contemLink(textoMsg)) {
                    const quemMandou = msg.key.participantAlt || msg.key.participant || ""
                    const numMandou = String(quemMandou).split("@")[0].split(":")[0]

                    try {
                        await sock.sendMessage(jid, { delete: msg.key })
                    } catch (errDel) {
                        console.log("ERRO AO APAGAR LINK:", errDel)
                    }

                    await sock.sendMessage(jid, {
                        text: `🚫 *LINK PROIBIDO!* @${numMandou}, links estão bloqueados neste grupo pelo */antilink*.`,
                        mentions: quemMandou ? [quemMandou] : []
                    })
                    return
                }
            } catch (errAntilink) {
                console.log("ERRO ANTILINK:", errAntilink)
            }
        }

        // ==========================
        // SISTEMA FIGBAN (APENAS ADM)
        // ==========================
        if (jid.endsWith("@g.us")) {
            try {
                const { extrairStickerMsg, ehFigban } = require("./database/figbanHelper")

                const stickerEnviado = extrairStickerMsg(msg.message)
                const contextInfo =
                    msg.message?.extendedTextMessage?.contextInfo ||
                    msg.message?.stickerMessage?.contextInfo ||
                    {}

                const quotedMsg = contextInfo.quotedMessage
                const stickerRespondido = extrairStickerMsg(quotedMsg)

                const quemEnviou = msg.key.participantAlt || msg.key.participant || ""
                const numQuemEnviou = String(quemEnviou).split("@")[0].split(":")[0]

                let alvoBan = null

                // Caso 1: enviou a figurinha FigBan respondendo à mensagem de alguém
                if (stickerEnviado && ehFigban(stickerEnviado) && contextInfo.participant) {
                    alvoBan = contextInfo.participant
                }

                // Caso 2: enviou a figurinha FigBan e depois respondeu a ela marcando @usuario
                if (!alvoBan && stickerRespondido && ehFigban(stickerRespondido)) {
                    alvoBan = contextInfo.mentionedJid?.[0] || null
                }

                if (alvoBan) {
                    const metaGrupo = await sock.groupMetadata(jid)
                    const participantes = metaGrupo.participants || []

                    const numAlvo = String(alvoBan).split("@")[0].split(":")[0]

                    const remetenteMembro = participantes.find(p => {
                        const nId = String(p.id || "").split("@")[0].split(":")[0]
                        const nJid = String(p.jid || "").split("@")[0].split(":")[0]
                        const nLid = String(p.lid || "").split("@")[0].split(":")[0]
                        return (
                            (numQuemEnviou && (nId === numQuemEnviou || nJid === numQuemEnviou || nLid === numQuemEnviou)) ||
                            p.id === quemEnviou ||
                            p.jid === quemEnviou ||
                            p.lid === quemEnviou
                        )
                    })

                    const remetenteEhAdm = Boolean(
                        remetenteMembro &&
                        (remetenteMembro.admin === "admin" || remetenteMembro.admin === "superadmin")
                    )

                    if (!remetenteEhAdm) {
                        return
                    }

                    const alvoMembro = participantes.find(p => {
                        const nId = String(p.id || "").split("@")[0].split(":")[0]
                        const nJid = String(p.jid || "").split("@")[0].split(":")[0]
                        const nLid = String(p.lid || "").split("@")[0].split(":")[0]
                        return (
                            (numAlvo && (nId === numAlvo || nJid === numAlvo || nLid === numAlvo)) ||
                            p.id === alvoBan ||
                            p.jid === alvoBan ||
                            p.lid === alvoBan
                        )
                    })

                    const jidParaBanir = alvoMembro?.jid || alvoMembro?.id || alvoBan
                    const numParaBanir = String(jidParaBanir).split("@")[0].split(":")[0]

                    // Evita auto-ban ou banir o dono/superadmin
                    const alvoEhSuperAdm = alvoMembro?.admin === "superadmin"
                    if (numParaBanir && numParaBanir !== numQuemEnviou && !alvoEhSuperAdm) {
                        await sock.groupParticipantsUpdate(jid, [jidParaBanir], "remove")
                        await sock.sendMessage(jid, {
                            text: `🔨 *FIGBAN!* @${numParaBanir} foi banido do grupo pela figurinha!`,
                            mentions: [jidParaBanir]
                        })
                        return
                    }
                }
            } catch (errFigBan) {
                console.log("ERRO FIGBAN:", errFigBan)
            }
        }

        // ==========================
        // SISTEMA DE MUTE
        // ==========================

        try {

            const participante =
                msg.key.participantAlt ||
                msg.key.participant ||
                ""

            const arquivoMute =
                "./database/mutes.json"

            let mutes = []

            if (fs.existsSync(arquivoMute)) {

                try {

                    const conteudo =
                        fs.readFileSync(
                            arquivoMute,
                            "utf8"
                        )

                    mutes =
                        conteudo.trim() === ""
                        ? []
                        : JSON.parse(conteudo)

                }

                catch {

                    mutes = []

                }

            }

            const agora = Date.now()

            mutes = mutes.filter(
                m => m.expira > agora
            )

            fs.writeFileSync(
                arquivoMute,
                JSON.stringify(
                    mutes,
                    null,
                    2
                )
            )

            const muteado =
                mutes.find(m =>
                    m.grupo ===
                    msg.key.remoteJid &&
                    (
                        m.usuario === participante ||
                        m.usuario === msg.key.participant ||
                        m.usuario === msg.key.participantAlt
                    )
                )

            if (muteado) {

                try {

                    await sock.sendMessage(
                        msg.key.remoteJid,
                        {
                            delete: msg.key
                        }
                    )

                }

                catch {

                    console.log(
                        "⚠ Não consegui apagar mensagem."
                    )

                }

                // ==========================
                // CONTADOR DE TENTATIVAS
                // ==========================

                const arquivoAvisos =
                    "./database/muteAvisos.json"

                let avisos = {}

                if (
                    fs.existsSync(
                        arquivoAvisos
                    )
                ) {

                    try {

                        avisos = JSON.parse(
                            fs.readFileSync(
                                arquivoAvisos,
                                "utf8"
                            )
                        )

                    }

                    catch {

                        avisos = {}

                    }

                }

                const chave =
                    `${msg.key.remoteJid}_${participante}`

                if (!avisos[chave]) {

                    avisos[chave] = 0

                }

                avisos[chave]++

                // ==========================
                // A CADA 3 MENSAGENS
                // ==========================

                if (
                    avisos[chave] >= 3
                ) {

                    avisos[chave] = 0

                    const restante =
                        muteado.expira -
                        Date.now()

                    let textoTempo = ""

                    const segundos =
                        Math.floor(
                            restante / 1000
                        )

                    const minutos =
                        Math.floor(
                            segundos / 60
                        )

                    const horas =
                        Math.floor(
                            minutos / 60
                        )

                    const dias =
                        Math.floor(
                            horas / 24
                        )

                    if (dias > 0) {

                        textoTempo =
                            `${dias} dia(s)`

                    }

                    else if (
                        horas > 0
                    ) {

                        textoTempo =
                            `${horas} hora(s)`

                    }

                    else if (
                        minutos > 0
                    ) {

                        textoTempo =
                            `${minutos} minuto(s)`

                    }

                    else {

                        textoTempo =
                            `${segundos} segundo(s)`

                    }

                    await sock.sendMessage(
                        msg.key.remoteJid,
                        {
                            text:
`┏━━━━━━━━ ༺ 🦋 ༻ ━━━━━━━┓
┃  *𝕾𝖎𝖑𝖊̂𝖓𝖈𝖎𝖔 𝖉𝖔 𝕿𝖚́𝖒𝖚𝖑𝖔*
┃
┃ “Shh... Os mortos não falam, e você
┃ ainda pertence às sombras. Aguarde
┃ o seu ritual de libertação.”
┃
┃ 🔇 *Usuário:* @${participante.split("@")[0]}
┃  ⏳ *Tempo:* ${textoTempo}
┗━━━─━━━━ ༺ 🦋 ༻ ━━━━━━━┛`,
                            mentions: [
                                participante
                            ]
                        }
                    )

                }

                fs.writeFileSync(
                    arquivoAvisos,
                    JSON.stringify(
                        avisos,
                        null,
                        2
                    )
                )

                return

            }

        }

        catch (err) {

            console.log(
                "ERRO MUTE:",
                err
            )

        }

        try {

            const jid =
                msg.key.remoteJid

            const textoMensagem =
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const arquivoConfig =
                "./database/antipalavrao.json"

            const arquivoPalavroes =
                "./database/palavroes.json"

            let config = {}
            let palavroes = []

            if (
                fs.existsSync(
                    arquivoConfig
                )
            ) {

                try {

                    const rawConfig =
                        fs.readFileSync(
                            arquivoConfig,
                            "utf8"
                        )

                    config =
                        rawConfig.trim() === ""
                        ? {}
                        : JSON.parse(rawConfig)

                }

                catch {

                    config = {}

                }

            }

            if (
                fs.existsSync(
                    arquivoPalavroes
                )
            ) {

                try {

                    const rawPalavroes =
                        fs.readFileSync(
                            arquivoPalavroes,
                            "utf8"
                        )

                    palavroes =
                        rawPalavroes.trim() === ""
                        ? []
                        : JSON.parse(rawPalavroes)

                }

                catch {

                    palavroes = []

                }

            }

            if (
                config[jid]?.ativo
            ) {

                const textoLimpo =
                    normalizarTexto(
                        textoMensagem
                    )

                const encontrou =
                    palavroes.some(
                        palavra =>
                            textoLimpo.includes(
                                normalizarTexto(
                                    palavra
                                )
                            )
                    )

                if (encontrou) {

                    await sock.sendMessage(
                        jid,
                        {
                            delete: msg.key
                        }
                    )

                    await sock.sendMessage(
                        jid,
                        {
                            text:
`🚫 Mensagem removida por conter linguagem proibida.`
                        }
                    )

                    return

                }

            }

        }

        catch (err) {

            console.log(
                "ERRO ANTI-PALAVRAO:",
                err
            )

        }

        // ==========================
        // TEXTO DA MENSAGEM
        // ==========================

        const textoBruto =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            msg.message?.videoMessage?.caption ||
            msg.message?.imageMessage?.caption ||
            ""

        const texto =
            typeof textoBruto === "string"
                ? textoBruto.trim()
                : ""

        // ==========================
        // RESPOSTA DO SISTEMA NICK
        // ==========================

        if (/^\d+$/.test(texto.trim())) {

            const arquivo =
                "./database/nicks.json"

            if (fs.existsSync(arquivo)) {

                try {

                    const banco = JSON.parse(
                        fs.readFileSync(
                            arquivo,
                            "utf8"
                        )
                    )

                    const usuario =
                        msg.key.participantAlt ||
                        msg.key.participant ||
                        msg.key.remoteJid

                    const numero =
                        texto.trim()

                    console.log("USUARIO:", usuario)
                    console.log("NUMERO:", numero)
                    console.log("BANCO:", banco[usuario])

                    if (
                        banco[usuario] &&
                        banco[usuario][numero]
                    ) {

                        await sock.sendMessage(
                            msg.key.remoteJid,
                            {
                                text:
                                    banco[usuario][numero]
                            }
                        )

                        delete banco[usuario]

                        fs.writeFileSync(
                            arquivo,
                            JSON.stringify(
                                banco,
                                null,
                                2
                            )
                        )

                        return
                    }

                }

                catch {}

            }

        }

 // ==========================
        // INTERPRETAÇÃO + CASTIGO + BLOQUEIO + EXECUÇÃO
        // ==========================
        const { detectarPrefixo, carregarConfigPrefixo } = require("./database/prefixoHelper")
        const prefDetectado = detectarPrefixo(texto)
        const textoComBarra = prefDetectado
            ? `/${prefDetectado.semPrefixo}`
            : null

        const resolvido = textoComBarra
            ? resolverComando(textoComBarra, comandosOficiais)
            : null

        if (resolvido) {
            const {
                lerBloqueios,
                formatarDuracao
            } = require("./database/moderacaoHelper")

            const idsRemetente = [
                msg.key.participantAlt,
                msg.key.participant,
                jid
            ].filter(Boolean)

            const remetenteCmd = msg.key.participantAlt || msg.key.participant || jid
            const chaveResolvida = resolvido.comando
                ? limparTextoBase(resolvido.comando).replace(/[^a-z0-9]/g, "")
                : ""
            const moduloComando = chaveResolvida ? mapaComandos.get(chaveResolvida) : null
            const nomeCanônicoCmd = moduloComando?.nome
                ? `/${String(moduloComando.nome).replace(/^\/+/, "").toLowerCase()}`
                : `/${resolvido.digitado || ""}`

            // 1) Se o usuário estiver de castigo, apaga o comando, impede a execução e avisa
            if (jid.endsWith("@g.us")) {
                const arquivoCastigos = "./database/castigos.json"
                let castigos = []

                if (fs.existsSync(arquivoCastigos)) {
                    try {
                        const rawC = fs.readFileSync(arquivoCastigos, "utf8")
                        castigos = rawC.trim() === "" ? [] : JSON.parse(rawC)
                    } catch {
                        castigos = []
                    }
                }

                const agoraCastigo = Date.now()
                castigos = Array.isArray(castigos)
                    ? castigos.filter(c => Number(c?.expira || 0) > agoraCastigo)
                    : []

                const castigoAtivo = castigos.find(c => {
                    if (c.grupo !== jid) return false
                    const listaIds = Array.isArray(c.ids) ? c.ids : [c.usuario]
                    return listaIds.some(id => idsRemetente.includes(id))
                })

                if (castigoAtivo) {
                    castigoAtivo.tentativas = (Number(castigoAtivo.tentativas) || 0) + 1
                    const atingiuTres = castigoAtivo.tentativas >= 3
                    if (atingiuTres) {
                        castigoAtivo.tentativas = 0
                    }

                    fs.writeFileSync(arquivoCastigos, JSON.stringify(castigos, null, 2))

                    try {
                        await sock.sendMessage(jid, { delete: msg.key })
                    } catch {}

                    const adminResp = castigoAtivo.admin
                    const numUsuario = String(remetenteCmd).split("@")[0].split(":")[0]
                    const numAdmin = String(adminResp).split("@")[0].split(":")[0]
                    const restanteMs = Math.max(1000, Number(castigoAtivo.expira) - agoraCastigo)

                    await sock.sendMessage(jid, {
                        text: atingiuTres
                            ? `⛓️ *AVISO DE CASTIGO (3 TENTATIVAS)*\n\n• @${numUsuario} tentou usar comandos *3 vezes* enquanto está de castigo!\n• *ADM responsável pelo castigo:* @${numAdmin || "ADM"}\n• *Aviso:* Você está de castigo e *não consegue mandar nenhum comando* (tempo restante: *${formatarDuracao(restanteMs)}*).`
                            : `⛓️ @${numUsuario}, você está de *castigo* aplicado por @${numAdmin || "ADM"} e não pode usar comandos (tempo restante: *${formatarDuracao(restanteMs)}*).`,
                        mentions: [remetenteCmd, adminResp].filter(Boolean)
                    })
                    return
                }

                // 2) Se o comando estiver bloqueado por /bloqueio, impede o uso por qualquer pessoa
                if (nomeCanônicoCmd !== "/desbloqueio" && nomeCanônicoCmd !== "/bloqueio") {
                    const bloqueados = lerBloqueios(jid)
                    if (bloqueados.includes(nomeCanônicoCmd) || bloqueados.includes(chaveResolvida)) {
                        await sock.sendMessage(jid, { react: { text: "🔒", key: msg.key } })
                        await sock.sendMessage(jid, {
                            text: `🔒 O comando *${nomeCanônicoCmd}* está *bloqueado* neste grupo no momento.`
                        })
                        return
                    }
                }
            }

            // 3) Executa o comando encontrado (passando textoComBarra para compatibilidade total)
            if (moduloComando) {
                if (nomeCanônicoCmd === "/perfil") {
                    console.log("ENTROU NO PERFIL")
                }

                try {
                    await moduloComando.executar(sock, msg, textoComBarra, resolvido.args)
                } catch (errCmd) {
                    console.log(`ERRO AO EXECUTAR ${nomeCanônicoCmd}:`, errCmd)
                    await sock.sendMessage(jid, {
                        text: `❌ Ocorreu um erro ao executar *${nomeCanônicoCmd}*.`
                    })
                }
                return
            }

            // 4) Comando não encontrado -> sugere o mais próximo já com o prefixo que a pessoa usou
            const prefixoUsado = prefDetectado.prefixo
            const sugestaoBruta = sugerirComando(
                textoComBarra,
                comandosExistentes
            )
            const sugestaoFormatada = sugestaoBruta
                ? sugestaoBruta.replace(/^\//, prefixoUsado)
                : `${prefixoUsado}menu`

            await sock.sendMessage(
                msg.key.remoteJid,
                {
                    react: {
                        text: "🚫",
                        key: msg.key
                    }
                }
            )

            await sock.sendMessage(
                msg.key.remoteJid,
                {
                    text:
`┏═•❃༺✿༻❃•═┓
├✯ 𝐂𝐨𝐦𝐚𝐧𝐝𝐨: *${texto}*
│𝐍𝐚̃𝐨 𝐄𝐧𝐜𝐨𝐧𝐭𝐫𝐚𝐝𝐨
├✯ Talvez você quis dizer:
│ *${sugestaoFormatada}*
├✯ Digite *${prefixoUsado}menu*
│ E veja os comandos
┗═•❃༺✿༻❃•═┛`
                }
            )
            return
        }

const {
            obterPedidoPendente,
            removerPedidoPendente,
            registrarNamoro,
            registrarCasamento,
            registrarAdocao,
            extrairNumero: extrairNumRel
        } = require("./database/relacionamentoHelper")

        const respostaCasamento = String(texto || "").trim().toLowerCase()
        if (!respostaCasamento.startsWith("/") && /^(sim|s|aceito|nao|não|n|recuso)$/i.test(respostaCasamento)) {
            const jidAtual = msg.key.remoteJid
            const autorMsg =
                msg.key.participantAlt ||
                msg.key.participant ||
                jidAtual

            const candidatosAutor = [autorMsg]
            if (jidAtual.endsWith("@g.us")) {
                try {
                    const { obterMetadataGrupoRapido } = require("./database/grupoHelper")
                    const grupo = await obterMetadataGrupoRapido(sock, jidAtual)
                    const numAutor = extrairNumRel(autorMsg)
                    const membro = (grupo?.participants || []).find(p => {
                        const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                        if (campos.includes(autorMsg)) return true
                        const nums = campos.map(c => extrairNumRel(c)).filter(Boolean)
                        return Boolean(numAutor && nums.includes(numAutor))
                    })
                    if (membro) {
                        candidatosAutor.push(membro.id, membro.jid, membro.lid, membro.phoneNumber)
                    }
                } catch {}
            }

            const pedido = obterPedidoPendente(jidAtual, candidatosAutor)
            if (pedido) {
                removerPedidoPendente(pedido)
                const aceitou = /^(sim|s|aceito)$/i.test(respostaCasamento)
                const mencoes = Array.from(new Set([pedido.quemPediuJid, pedido.alvoJid, autorMsg].filter(Boolean)))

                if (pedido.tipo === "namoro") {
                    if (aceitou) {
                        registrarNamoro(pedido.quemPediuJid, pedido.alvoJid)
                        await sock.sendMessage(jidAtual, {
                            text:
`💘🎉 *NAMORO ASSUMIDO!* 🎉💘

@${pedido.quemPediuNum} e @${pedido.alvoNum} agora estão *namorando*!
Quando estiverem prontos, podem usar \`/casar\`!`,
                            mentions: mencoes
                        }, { quoted: msg })
                    } else {
                        await sock.sendMessage(jidAtual, {
                            text: `💔 @${pedido.alvoNum} recusou o pedido de namoro de @${pedido.quemPediuNum}.`,
                            mentions: mencoes
                        }, { quoted: msg })
                    }
                    return
                }

                if (pedido.tipo === "adocao") {
                    if (aceitou) {
                        const conjugeJid = pedido.extra?.segundoResponsavel
                            ? `${pedido.extra.segundoResponsavel}@s.whatsapp.net`
                            : null
                        registrarAdocao(pedido.quemPediuJid, conjugeJid, pedido.alvoJid)
                        const textoPais = pedido.extra?.segundoResponsavel
                            ? `@${pedido.quemPediuNum} e *@${pedido.extra.segundoResponsavel}*`
                            : `@${pedido.quemPediuNum}`

                        await sock.sendMessage(jidAtual, {
                            text:
`👶🎉 *ADOÇÃO OFICIALIZADA!* 🎉👶

@${pedido.alvoNum} agora é filho(a) de ${textoPais}! 🏠💖`,
                            mentions: mencoes
                        }, { quoted: msg })
                    } else {
                        await sock.sendMessage(jidAtual, {
                            text: `😢 @${pedido.alvoNum} não aceitou ser adotado(a) por @${pedido.quemPediuNum}.`,
                            mentions: mencoes
                        }, { quoted: msg })
                    }
                    return
                }

                if (aceitou) {
                    registrarCasamento(pedido.quemPediuJid, pedido.alvoJid)
                    await sock.sendMessage(jidAtual, {
                        text:
`💒🎉 *CASAMENTO OFICIALIZADO!* 🎉💒

@${pedido.quemPediuNum} e @${pedido.alvoNum} agora estão *casados*!
Que venha a lua de mel no RPG! 🥂💍`,
                        mentions: mencoes
                    }, { quoted: msg })
                } else {
                    await sock.sendMessage(jidAtual, {
                        text: `💔 @${pedido.alvoNum} recusou o pedido de casamento de @${pedido.quemPediuNum}... Sobrou só a saudade.`,
                        mentions: mencoes
                    }, { quoted: msg })
                }
                return
            }
        }

        // ==========================
        // COMANDOS
        // ==========================

        if (texto === "/ping") {

            const comando =
                require("./comandos/ping")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (texto === "/menu") {

            const comando =
                require("./comandos/menu")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.toLowerCase() === "/menurpg"
        ) {

            const comando =
                require("./comandos/menurpg")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (/^\/(addvip|addpremium)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/addpremium")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(removervip|remvip|removepremium)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/removepremium")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(menuvip|menupremium)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/menuvip")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/dailyvip(\s|$)/i.test(texto)) {
            const comando = require("./comandos/dailyvip")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/minerarvip(\s|$)/i.test(texto)) {
            const comando = require("./comandos/minerarvip")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/roletavip(\s|$)/i.test(texto)) {
            const comando = require("./comandos/roletavip")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/hidetag(\s|$)/i.test(texto)) {
            const comando = require("./comandos/hidetag")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/treinarvip(\s|$)/i.test(texto)) {
            const comando = require("./comandos/treinarvip")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/shipvip(\s|$)/i.test(texto)) {
            const comando = require("./comandos/shipvip")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/or[aá]culo(\s|$)/i.test(texto)) {
            const comando = require("./comandos/oraculo")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/cagar(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/cagar")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/laxante(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/laxante")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/minerar(\s|$)/i.test(texto)
        ) {

            const comando =
                require("./comandos/minerar")

            await comando.executar(
                sock,
                msg 
            )

        }

        if (/^\/(cassino|casino|slot)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/cassino")
            await comando.executar(sock, msg, texto)
            return
        }

        else if (
            /^\/carteira(\s|$)/i.test(texto)
        ) {

            const comando =
                require("./comandos/carteira")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (/^\/(namorar|namoro)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/namorar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(terminar|terminarnamoro)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/terminar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/adotar(\s|$)/i.test(texto)) {
            const comando = require("./comandos/adotar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/cagar(\s|$)/i.test(texto)) {
            const comando = require("./comandos/cagar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/laxante(\s|$)/i.test(texto)) {
            const comando = require("./comandos/laxante")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(adotarpet|adotar\s*pet)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/adotarpet")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/alimentar(\s|$)/i.test(texto)) {
            const comando = require("./comandos/alimentar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/treinar(\s|$)/i.test(texto)) {
            const comando = require("./comandos/treinar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(perfilpet|perfil\s*pet|pet)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/perfilpet")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/nomepet(\s|$)/i.test(texto)) {
            const comando = require("./comandos/nomepet")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(carinho|brincar)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/carinho")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/passear(\s|$)/i.test(texto)) {
            const comando = require("./comandos/passear")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(rankpet|toppet)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/rankpet")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/comprar\s*cacha[çc]a(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/comprarcachaca")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/embebedar(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/embebedar")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/doargold(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/doargold")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/comprar\s*picareta(\s|$)/i.test(texto)
        ) {

            const comando =
                require("./comandos/comprarpicareta")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.toLowerCase() === "/menuadm"
        ) {

            const comando =
                require("./comandos/menuadm")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.toLowerCase() === "/menudono"
        ) {

            const comando =
                require("./comandos/menudono")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            /^\/assaltarbanco(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/assaltarbanco")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/addfigban(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/addfigban")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/gpadms(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/gpadms")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/gpmembros(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/gpmembros")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/rankgold(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/rankgold")
            await comando.executar(sock, msg)
        }

        else if (
            texto.toLowerCase().startsWith("/ship")
        ) {

            const comando =
                require("./comandos/ship")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            /^\/casar(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/casar")
            await comando.executar(sock, msg)
        }
        
        else if (
            /^\/divorciar(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/divorciar")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/ppt(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/ppt")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/chance(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/chance")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/(rankcorno|rankgado)(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/rankcorno")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/fofoca(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/fofoca")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/tapa(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/tapa")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/abra[çc]ar(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/abracar")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/beijar(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/beijar")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/loja(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/loja")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/toimg(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/toimg")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/l[eé]sbica(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/lesbica")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/gay(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/gay")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/down(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/down")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/autista(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/autista")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/pcd(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/pcd")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/corno(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/corno")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/louco(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/louco")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/antilink(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/antilink")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/link(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/link")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/castigo(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/castigo")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/bloqueio(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/bloqueio")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/desbloqueio(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/desbloqueio")
            await comando.executar(sock, msg, texto)
        }

        else if (
            texto === "/addpremium"
        ) {

            const comando =
                require("./comandos/addpremium")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto === "/removepremium"
        ) {

            const comando =
                require("./comandos/removepremium")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            /^\/s(\s|$)/i.test(texto)
        ) {

            const comando =
                require("./comandos/s")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.toLowerCase() === "/status"
        ) {

            const comando =
                require("./comandos/status")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.startsWith("/mute")
        ) {

            const comando =
                require("./comandos/mute")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            /^\/perfil\s*rpg(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/perfilrpg")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/perfil(\s|$)/i.test(texto)
        ) {
            console.log("ENTROU NO PERFIL")
            const comando = require("./comandos/perfil")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/infopicaretas?(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/infopicareta")
            await comando.executar(sock, msg)
        }

        else if (
            texto.toLowerCase().startsWith("/infocmd")
        ) {

            const comando =
                require("./comandos/infocmd")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.startsWith("/unmute")
        ) {

            const comando =
                require("./comandos/unmute")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (texto.startsWith("/ban")) {

            const comando = require("./comandos/ban")
            await comando.executar(sock, msg)

        }

        else if (texto === "/onadv") {

            const comando = require("./comandos/onadv")
            await comando.executar(sock, msg)

        }

        else if (texto === "/offadv") {

            const comando = require("./comandos/offadv")
            await comando.executar(sock, msg)

        }

        else if (texto.startsWith("/adv")) {

            const comando =
                require("./comandos/adv")

            await comando.executar(sock, msg)
        }

        else if (
            /^\/veradv(\s|$)/i.test(texto)
        ) {

            const comando =
                require("./comandos/veradv")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            /^\/therian(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/therian")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/trans(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/trans")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/nazista(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/nazista")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/pedofilo(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/pedofilo")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/budista(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/budista")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/crist[ãa]o(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/cristão")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/mu[çc]ulmano(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/muçulmano")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/hindu(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/hindu")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/judaico(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/judaico")
            await comando.executar(sock, msg)
        }

        else if (texto.startsWith("/chat")) {

            const comando =
                require("./comandos/chat")

            const args =
                texto
                    .replace("/chat", "")
                    .trim()
                    .split(" ")

            await comando.executar(sock, msg, args)
        }

        else if (texto === "/onpalavrao") {

            const comando =
                require("./comandos/onpalavrao")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (texto === "/offpalavrao") {

            const comando =
                require("./comandos/offpalavrao")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (texto === "/onbv") {

            const comando =
                require("./comandos/onbv")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (texto === "/offbv") {

            const comando =
                require("./comandos/offbv")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.toLowerCase().startsWith("/nick")
        ) {

            const comando =
                require("./comandos/nick")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.startsWith("/promover")
        ) {

            const comando =
                require("./comandos/promover")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.startsWith("/rebaixar")
        ) {

            const comando =
                require("./comandos/rebaixar")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (/^\/pescar(\s|$)/i.test(texto)) {
            const comando = require("./comandos/pescar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(cacar|caçar)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/cacar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/deserdar(\s|$)/i.test(texto)) {
            const comando = require("./comandos/deserdar")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(fugirdecasa|fugir\s*de\s*casa)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/fugirdecasa")
            await comando.executar(sock, msg, texto)
        }

        else if (
            texto.toLowerCase().startsWith("/check")
        ) {

            const comando =
                require("./comandos/check")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (
            texto.toLowerCase().startsWith("/admins")
        ) {

            const comando =
                require("./comandos/admins")

            await comando.executar(
                sock,
                msg
            )

        }

        else if (/^\/adddono(\s|$)/i.test(texto)) {
            const comando = require("./comandos/adddono")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/removerdono(\s|$)/i.test(texto)) {
            const comando = require("./comandos/removerdono")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/addgold(\s|$)/i.test(texto)) {
            const comando = require("./comandos/addgold")
            await comando.executar(sock, msg, texto)
        }

        else if (/^\/(remgold|removegold|tirargold)(\s|$)/i.test(texto)) {
            const comando = require("./comandos/remgold")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/roubar(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/roubar")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/trabalhar(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/trabalhar")
            await comando.executar(sock, msg)
        }

        else if (
            /^\/moeda(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/moeda")
            await comando.executar(sock, msg, texto)
        }

        else if (
            /^\/(banco|depositar|deposita|dep|sacar|saca)(\s|$)/i.test(texto)
        ) {
            const comando = require("./comandos/banco")
            await comando.executar(sock, msg, texto)
        }

        else if (
            texto.toLowerCase() === "/conselho"
        ) {

            const comando =
                require("./comandos/conselho")

            await comando.executar(
                sock,
                msg
            )

        }

else if (
            texto.toLowerCase() === "/infobot"
        ) {

            const comando =
                require("./comandos/infobot")

            await comando.executar(
                sock,
                msg
            )

        }

    })

    sock.ev.on(
        "group-participants.update",
        async (dados) => {

            if (!dados?.id || dados.action !== "add") return

            let config = {}

            try {
                const rawBv = fs.readFileSync(
                    "./database/boasvindas.json",
                    "utf8"
                )
                config = rawBv.trim() === "" ? {} : JSON.parse(rawBv)
            } catch {
                config = {}
            }

            if (!config[dados.id]?.ativo) return

            let metadata
            try {
                metadata = await sock.groupMetadata(dados.id)
            } catch (err) {
                console.log("Erro ao buscar metadata do grupo:", err)
                return
            }

            const grupo = metadata.subject

            for (const membro of dados.participants) {

                // 🔥 FIX PRINCIPAL AQUI
                const jid = typeof membro === "string"
                    ? membro
                    : membro?.id

                if (!jid) continue

                const numero = String(jid).replace("@s.whatsapp.net", "")

                const mensagem =
`🩸 Olá @${numero}!

Seja muito bem-vindo(a) ao grupo *${grupo}* 🌸

Aqui temos uma comunidade incrível e a Hu Tao está sempre observando 👻

🤖 Sistema de IA integrado

Se precisar de ajuda com o bot utilize:

/chat sua dúvida

Divirta-se e respeite todos os membros! ✨`

                try {
                    await sock.sendMessage(dados.id, {
                        text: mensagem,
                        mentions: [jid]
                    })
                } catch (err) {
                    console.log("Erro boas-vindas:", err)
                }
            }
        }
    )
}

function normalizarTexto(texto) {

    return texto
        .toLowerCase()
        .replace(/4/g, "a")
        .replace(/@/g, "a")
        .replace(/3/g, "e")
        .replace(/1/g, "i")
        .replace(/0/g, "o")
        .replace(/5/g, "s")
        .replace(/[^a-zà-ú]/g, "")

}

function sugerirComando(comandoDigitado, comandos) {

    comandoDigitado =
        comandoDigitado.toLowerCase()

    let melhor = null
    let maiorPontuacao = 0

    for (const cmd of comandos) {

        let pontos = 0

        for (const letra of comandoDigitado) {

            if (cmd.includes(letra)) {

                pontos++

            }

        }

        if (pontos > maiorPontuacao) {

            maiorPontuacao = pontos
            melhor = cmd

        }

    }

    return melhor

}

async function reagir(sock, msg) {

    try {

        await sock.sendMessage(
            msg.key.remoteJid,
            {
                react: {
                    text: "🩸",
                    key: msg.key
                }
            }
        )

    }

    catch {}
}

iniciarBot()