const fs = require("fs")
const path = require("path")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

const ARQUIVO_CASSINO = path.resolve(__dirname, "..", "database", "cassino_diario.json")

const CUSTO_FICHA = 20
const LIMITE_CHANCES_DIA = 5
const DURACAO_DIA_MS = 24 * 60 * 60 * 1000 // 24 horas

const CHANCE_GANHAR = 0.15 // 15% de chance de ganhar (baixa), 85% de perder
const PREMIO_MIN = 200
const PREMIO_MAX = 500

const FRUTAS = ["🍓", "🥥", "🍒", "🍉", "🍇", "🍐", "🍋"]

function carregarJson(caminho, padrao) {
    try {
        if (!fs.existsSync(caminho)) return padrao
        const raw = fs.readFileSync(caminho, "utf8")
        return raw.trim() === "" ? padrao : JSON.parse(raw)
    } catch {
        return padrao
    }
}

function salvarJson(caminho, dados) {
    try {
        const dir = path.dirname(caminho)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(caminho, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR CASSINO:", err.message)
    }
}

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

async function obterIdsCandidatos(sock, jid, usuario) {
    let membro = null
    if (jid.endsWith("@g.us")) {
        try {
            const grupo = await obterMetadataGrupoRapido(sock, jid)
            const numUsu = extrairNumero(usuario)

            membro = (grupo?.participants || []).find(p => {
                const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                if (campos.includes(usuario)) return true
                const nums = campos.map(c => extrairNumero(c)).filter(Boolean)
                return Boolean(numUsu && nums.includes(numUsu))
            })
        } catch {}
    }

    return Array.from(
        new Set(
            [
                usuario,
                membro?.id,
                membro?.jid,
                membro?.lid,
                membro?.phoneNumber
            ].filter(Boolean)
        )
    )
}

function resolverPerfilNoBanco(banco, idsCandidatos, agora) {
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

    return obterJogador(banco, idsCandidatos[0], agora)
}

function obterUsoDiario(dadosCassino, numUsuario, agora) {
    const registro = dadosCassino[numUsuario]
    if (!registro || agora - Number(registro.inicioCiclo || 0) >= DURACAO_DIA_MS) {
        dadosCassino[numUsuario] = {
            inicioCiclo: agora,
            usos: 0
        }
    }
    return dadosCassino[numUsuario]
}

function sortearFrutaDiferente(proibida) {
    const opcoes = FRUTAS.filter(f => f !== proibida)
    return opcoes[Math.floor(Math.random() * opcoes.length)]
}

function montarGradeSlot(ganhou) {
    const topo = [
        FRUTAS[Math.floor(Math.random() * FRUTAS.length)],
        FRUTAS[Math.floor(Math.random() * FRUTAS.length)],
        FRUTAS[Math.floor(Math.random() * FRUTAS.length)]
    ]

    const baixo = [
        FRUTAS[Math.floor(Math.random() * FRUTAS.length)],
        FRUTAS[Math.floor(Math.random() * FRUTAS.length)],
        FRUTAS[Math.floor(Math.random() * FRUTAS.length)]
    ]

    let meio
    if (ganhou) {
        const frutaVencedora = FRUTAS[Math.floor(Math.random() * FRUTAS.length)]
        meio = [frutaVencedora, frutaVencedora, frutaVencedora]
    } else {
        const f1 = FRUTAS[Math.floor(Math.random() * FRUTAS.length)]
        const f2 = sortearFrutaDiferente(f1)
        const f3 = FRUTAS[Math.floor(Math.random() * FRUTAS.length)]
        meio = [f1, f2, f3]
        // Garante que não formou 3 iguais por coincidência
        if (meio[0] === meio[1] && meio[1] === meio[2]) {
            meio[2] = sortearFrutaDiferente(meio[0])
        }
    }

    return [topo, meio, baixo]
}

module.exports = {
    nome: "cassino",
    descricao: "Caça-níquel com 5 chances diárias, ficha de 20 golds e prêmio de 200 a 500 golds.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const numAutor = extrairNumero(autor)
            const nomeJogador = msg.pushName || `@${numAutor}`
            const agora = Date.now()

            const dadosCassino = carregarJson(ARQUIVO_CASSINO, {})
            const usoDiario = obterUsoDiario(dadosCassino, numAutor, agora)

            if (usoDiario.usos >= LIMITE_CHANCES_DIA) {
                salvarJson(ARQUIVO_CASSINO, dadosCassino)
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🎰 *𝐂𝐀𝐒𝐒𝐈𝐍𝐎 𝐃𝐀 𝐇𝐔 𝐓𝐀𝐎* 💸
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 🛑 *Seu limite no cassino esgotou!*
├ ⏳ Volte no próximo dia para novas *${LIMITE_CHANCES_DIA} chances*.
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const idsAutor = await obterIdsCandidatos(sock, jid, autor)
            const bancoRpg = lerBancoRpg()
            const perfil = resolverPerfilNoBanco(bancoRpg, idsAutor, agora)
            perfil.golds = Number(perfil.golds || 0)

            if (perfil.golds < CUSTO_FICHA) {
                salvarBancoRpg(bancoRpg)
                return sock.sendMessage(jid, {
                    text:
`🎰 @${numAutor}, cada ficha do cassino custa *${CUSTO_FICHA} golds* na carteira!
• *Seu saldo atual:* *${perfil.golds}$ Golds*
• Use \`/trabalhar\`, \`/minerar\` ou \`/sacar\` para pegar golds.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            // Consome 1 chance diária e cobra a ficha de 20 golds
            usoDiario.usos += 1
            const chancesRestantes = Math.max(0, LIMITE_CHANCES_DIA - usoDiario.usos)
            perfil.golds -= CUSTO_FICHA

            const ganhou = Math.random() < CHANCE_GANHAR
            const premio = ganhou
                ? Math.floor(Math.random() * (PREMIO_MAX - PREMIO_MIN + 1)) + PREMIO_MIN
                : 0

            if (ganhou) {
                perfil.golds += premio
            }

            salvarBancoRpg(bancoRpg)
            salvarJson(ARQUIVO_CASSINO, dadosCassino)

            const grade = montarGradeSlot(ganhou)
            const [topo, meio, baixo] = grade

            const statusResultado = ganhou
                ? `🎉 *JACKPOT! VOCÊ GANHOU +${premio} GOLDS!* 🎉`
                : `💀 *Você perdeu...* (-${CUSTO_FICHA} golds da ficha)`

            const legenda =
`Consiga 3 iguais na linha do meio para ganhar!
   ☆ *${nomeJogador}* ☆

╭─── ≪ •❈• ≫ ───╮
||  [ 💲 *SLOT* 💲 | *777* ]
||
||   ${topo[0]}  :  ${topo[1]}  :  ${topo[2]}
||   ${meio[0]}  :  ${meio[1]}  :  ${meio[2]}   ◄──
||   ${baixo[0]}  :  ${baixo[1]}  :  ${baixo[2]}
||
||   ${statusResultado}
||   [ 💲 *SLOT* 💲 | *777* ]
╰─── ≪ •❈• ≫ ───╯

• *Carteira:* *${perfil.golds}$ Golds*
• *Você tem ${chancesRestantes}/${LIMITE_CHANCES_DIA} chances restantes*`

            await sock.sendMessage(jid, {
                text: legenda,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /CASSINO:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao girar a máquina do cassino agora."
            }, { quoted: msg })
        }
    }
}