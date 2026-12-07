const fs = require("fs")
const path = require("path")
const {
    PICARETAS,
    LIMITE_MINERAR_HORA,
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterPicareta,
    obterProximaPicareta
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")
const { buscarNomeSalvo } = require("../database/nomesHelper")

const PASTA_MIDIA = "./midia"

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function carregarFotoPerfilRpg() {
    if (!fs.existsSync(PASTA_MIDIA)) {
        return null
    }

    const candidatos = [
        "perfil rpg.png",
        "perfil rpg.jpg",
        "perfil rpg.jpeg",
        "perfil rpg.webp"
    ]

    for (const nomeArquivo of candidatos) {
        const caminhoCompleto = path.join(PASTA_MIDIA, nomeArquivo)
        if (fs.existsSync(caminhoCompleto)) {
            return fs.readFileSync(caminhoCompleto)
        }
    }

    const encontrado = fs.readdirSync(PASTA_MIDIA).find(nome => {
        const min = nome.toLowerCase().trim()
        return min.startsWith("perfil rpg") && /\.(png|jpe?g|webp)$/i.test(min)
    })

    if (encontrado) {
        return fs.readFileSync(path.join(PASTA_MIDIA, encontrado))
    }

    return null
}

function acharPerfilRpgPorIdentificadores(banco, idsCandidatos, agora) {
    const setIds = new Set(idsCandidatos.filter(Boolean))
    const setNums = new Set(idsCandidatos.map(extrairNumero).filter(Boolean))

    let melhorChave = null
    let melhorPerfil = null

    for (const [chave, rawPerfil] of Object.entries(banco)) {
        const numChave = extrairNumero(chave)
        const bateu = setIds.has(chave) || (numChave && setNums.has(numChave))
        if (!bateu) continue

        const normalizado = normalizarPerfil(rawPerfil, agora)
        if (
            !melhorPerfil ||
            normalizado.golds > melhorPerfil.golds ||
            normalizado.nivelPicareta > melhorPerfil.nivelPicareta ||
            normalizado.mineracoes.length > melhorPerfil.mineracoes.length
        ) {
            melhorChave = chave
            melhorPerfil = normalizado
        }
    }

    if (melhorPerfil) {
        banco[melhorChave] = melhorPerfil
        return melhorPerfil
    }

    const chavePadrao = idsCandidatos.find(Boolean) || "desconhecido"
    const criado = normalizarPerfil({}, agora)
    banco[chavePadrao] = criado
    return criado
}

module.exports = {
    nome: "perfilrpg",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const extInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const alvo =
                extInfo.mentionedJid?.[0] ||
                extInfo.participant ||
                autor

            if (!alvo) return

            await sock.sendMessage(jid, {
                react: {
                    text: "🧙‍♂️",
                    key: msg.key
                }
            })

            let membro = null
            if (jid.endsWith("@g.us")) {
                try {
                    const grupo = await obterMetadataGrupoRapido(sock, jid)
                    const numAlvo = extrairNumero(alvo)

                    membro = (grupo?.participants || []).find(p => {
                        const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                        if (campos.includes(alvo)) return true
                        const nums = campos.map(c => extrairNumero(c)).filter(Boolean)
                        return Boolean(numAlvo && nums.includes(numAlvo))
                    })
                } catch {}
            }

            const idsCandidatos = Array.from(
                new Set(
                    [
                        alvo,
                        membro?.id,
                        membro?.jid,
                        membro?.lid,
                        membro?.phoneNumber
                    ].filter(Boolean)
                )
            )

            const agora = Date.now()
            const banco = lerBancoRpg()
            const perfil = acharPerfilRpgPorIdentificadores(banco, idsCandidatos, agora)
            salvarBancoRpg(banco)

            const picareta = obterPicareta(perfil.nivelPicareta)
            const proxima = obterProximaPicareta(perfil.nivelPicareta)
            const chancesMinerar = Math.max(0, LIMITE_MINERAR_HORA - perfil.mineracoes.length)

            const ehProprioPerfil = extrairNumero(autor) === extrairNumero(alvo)
            const nomeSalvo = buscarNomeSalvo(idsCandidatos)

            let nomeExibido = null
            if (membro?.notify && !/^\d+$/.test(String(membro.notify).trim())) {
                nomeExibido = membro.notify
            } else if (membro?.name && !/^\d+$/.test(String(membro.name).trim())) {
                nomeExibido = membro.name
            } else if (nomeSalvo && !/^\d+$/.test(String(nomeSalvo).trim())) {
                nomeExibido = nomeSalvo
            } else if (ehProprioPerfil && msg.pushName && !/^\d+$/.test(String(msg.pushName).trim())) {
                nomeExibido = msg.pushName
            }

            // Usa exatamente o identificador do `alvo` na menção para o WhatsApp marcar certinho
            const tagMencao = String(alvo).split("@")[0].split(":")[0]
            const rotuloJogador = nomeExibido
                ? `${nomeExibido} (@${tagMencao})`
                : `@${tagMencao}`

            const nivelAtual = perfil.nivelPicareta + 1
            const totalNiveis = PICARETAS.length

            const blocoEvolucao = proxima
                ? `├ ⬆️ *Próxima Picareta:*
│   ${proxima.nome} (*${picareta.precoProximo} golds*)`
                : `├ 👑 *Evolução Máxima:*
│   Picareta de Netherite desbloqueada!`

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   ⚔️ *𝐏𝐄𝐑𝐅𝐈𝐋 𝐃𝐎 𝐀𝐕𝐄𝐍𝐓𝐔𝐑𝐄𝐈𝐑𝐎* 🧭
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Jogador:*
│   ${rotuloJogador}
│
├ 💰 *Saldo na Carteira:*
│   *${perfil.golds}$ Golds*
│
├ ⛏️ *Picareta Equipada (${nivelAtual}/${totalNiveis}):*
│   ${picareta.destaque}
│
├ 📈 *Rendimento por Mineração:*
│   *${picareta.minGold}* a *${picareta.maxGold} golds*
│
${blocoEvolucao}
│
├ ⏳ *Energia de Mineração (1h):*
│   *${chancesMinerar}/${LIMITE_MINERAR_HORA}* chances disponíveis
│
├ 🎒 *Inventário & Buffs:*
│   • 🛡️ Escudo: ${perfil.escudo ? "✅ Ativo" : "❌ Não possui"}
│   • 🍺 Cachaça: ${perfil.cachaca ? "✅ Ativo" : "❌ Não possui"}
│   • 🩸 Vingançagold: ${perfil.vingancagold ? "✅ Ativo" : "❌ Não possui"}
╰━━━•❅•°•❈•°•❅•━━━╯`

            const fotoRpg = carregarFotoPerfilRpg()
            const mentions = alvo && String(alvo).includes("@") ? [alvo] : []

            if (fotoRpg) {
                await sock.sendMessage(jid, {
                    image: fotoRpg,
                    caption: legenda,
                    mentions
                })
            } else {
                await sock.sendMessage(jid, {
                    text: legenda,
                    mentions
                })
            }
        } catch (err) {
            console.log("ERRO PERFILRPG:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Não consegui carregar o perfil RPG agora."
            })
        }
    }
}