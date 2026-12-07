const fs = require("fs")
const path = require("path")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

const ARQUIVO_COFRE = path.resolve(__dirname, "..", "database", "cofre_banco.json")

function carregarCofre() {
    try {
        if (!fs.existsSync(ARQUIVO_COFRE)) return {}
        const raw = fs.readFileSync(ARQUIVO_COFRE, "utf8")
        return raw.trim() === "" ? {} : JSON.parse(raw)
    } catch {
        return {}
    }
}

function salvarCofre(dados) {
    try {
        const dir = path.dirname(ARQUIVO_COFRE)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(ARQUIVO_COFRE, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR COFRE BANCO:", err.message)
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

// Soma e unifica o saldo do cofre mesmo que o usuário tenha entrado por @lid e depois por telefone
function lerSaldoCofre(cofre, idsCandidatos) {
    const nums = Array.from(new Set(idsCandidatos.map(extrairNumero).filter(Boolean)))
    if (nums.length === 0) return { chave: "desconhecido", saldo: 0 }

    const chavePrincipal = nums[0]
    let total = 0

    for (const n of nums) {
        if (typeof cofre[n] === "number" && Number.isFinite(cofre[n])) {
            total += cofre[n]
            if (n !== chavePrincipal) {
                delete cofre[n]
            }
        }
    }

    cofre[chavePrincipal] = Math.max(0, Math.floor(total))
    return { chave: chavePrincipal, saldo: cofre[chavePrincipal] }
}

function parseQuantia(textoQtd, maximo) {
    const t = String(textoQtd || "").trim().toLowerCase()
    if (!t) return null
    if (/^(tudo|all|max|todos)$/.test(t)) return maximo
    const match = t.match(/\d+/)
    if (!match) return null
    const val = parseInt(match[0], 10)
    return Number.isNaN(val) || val <= 0 ? null : val
}

function interpretarComandoBanco(textoBruto) {
    const limpo = String(textoBruto || "").trim()

    // Caso 1: /deposita 100, /depositar 100, /dep 100, /guardar 100
    let m = limpo.match(/^\/(deposita|depositar|dep|guardar)(?:\s+(.*))?$/i)
    if (m) {
        return { acao: "depositar", restoQtd: (m[2] || "").trim() }
    }

    // Caso 2: /saca 100, /sacar 100, /retirar 100
    m = limpo.match(/^\/(saca|sacar|retirar)(?:\s+(.*))?$/i)
    if (m) {
        return { acao: "sacar", restoQtd: (m[2] || "").trim() }
    }

    // Caso 3: /banco [depositar|sacar] [valor]
    m = limpo.match(/^\/banco(?:\s+(.*))?$/i)
    if (m) {
        const args = (m[1] || "").trim().split(/\s+/).filter(Boolean)
        const sub = (args[0] || "ver").toLowerCase()
        const resto = args.slice(1).join(" ")

        if (/^(deposita|depositar|dep|guardar)$/.test(sub)) {
            return { acao: "depositar", restoQtd: resto }
        }
        if (/^(saca|sacar|retirar)$/.test(sub)) {
            return { acao: "sacar", restoQtd: resto }
        }
        return { acao: "ver", restoQtd: "" }
    }

    return { acao: "ver", restoQtd: "" }
}

module.exports = {
    nome: "banco",
    descricao: "Gerencia seu cofre bancário: deposita ou saca golds para proteger contra roubos.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const numAutor = extrairNumero(autor)
            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const agora = Date.now()
            const idsAutor = await obterIdsCandidatos(sock, jid, autor)

            const bancoRpg = lerBancoRpg()
            const perfil = resolverPerfilNoBanco(bancoRpg, idsAutor, agora)
            perfil.golds = Number(perfil.golds || 0)

            const cofre = carregarCofre()
            const infoCofre = lerSaldoCofre(cofre, idsAutor)

            const { acao, restoQtd } = interpretarComandoBanco(textoBruto)

            if (acao === "depositar") {
                const quantia = parseQuantia(restoQtd, perfil.golds)
                if (!quantia) {
                    salvarBancoRpg(bancoRpg)
                    salvarCofre(cofre)
                    return sock.sendMessage(jid, {
                        text:
`🏦 *DEPÓSITO NO BANCO*

Use:
• \`/deposita <valor | tudo>\`
• \`/depositar <valor | tudo>\`
• \`/banco depositar <valor | tudo>\`

👛 *Carteira atual:* *${perfil.golds}$ Golds*`,
                        mentions: [autor]
                    }, { quoted: msg })
                }

                if (quantia > perfil.golds) {
                    salvarBancoRpg(bancoRpg)
                    salvarCofre(cofre)
                    return sock.sendMessage(jid, {
                        text: `❌ @${numAutor}, você só tem *${perfil.golds}$ Golds* na carteira para depositar!`,
                        mentions: [autor]
                    }, { quoted: msg })
                }

                perfil.golds -= quantia
                cofre[infoCofre.chave] = infoCofre.saldo + quantia

                salvarBancoRpg(bancoRpg)
                salvarCofre(cofre)

                return sock.sendMessage(jid, {
                    text:
`🏦 *DEPÓSITO REALIZADO!* 🔒

👤 *Jogador:* @${numAutor}
📥 *Guardado no banco:* *+${quantia} golds*

👛 *Carteira (exposta a roubos):* *${perfil.golds}$ Golds*
🏦 *Cofre do Banco (protegido):* *${cofre[infoCofre.chave]}$ Golds*`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            if (acao === "sacar") {
                const quantia = parseQuantia(restoQtd, infoCofre.saldo)
                if (!quantia) {
                    salvarBancoRpg(bancoRpg)
                    salvarCofre(cofre)
                    return sock.sendMessage(jid, {
                        text:
`🏦 *SAQUE DO BANCO*

Use:
• \`/sacar <valor | tudo>\`
• \`/saca <valor | tudo>\`
• \`/banco sacar <valor | tudo>\`

🏦 *Saldo no banco:* *${infoCofre.saldo}$ Golds*`,
                        mentions: [autor]
                    }, { quoted: msg })
                }

                if (quantia > infoCofre.saldo) {
                    salvarBancoRpg(bancoRpg)
                    salvarCofre(cofre)
                    return sock.sendMessage(jid, {
                        text: `❌ @${numAutor}, você só tem *${infoCofre.saldo}$ Golds* guardados no banco!`,
                        mentions: [autor]
                    }, { quoted: msg })
                }

                cofre[infoCofre.chave] = infoCofre.saldo - quantia
                perfil.golds += quantia

                salvarBancoRpg(bancoRpg)
                salvarCofre(cofre)

                return sock.sendMessage(jid, {
                    text:
`🏦 *SAQUE REALIZADO!* 🪙

👤 *Jogador:* @${numAutor}
📤 *Retirado do banco:* *+${quantia} golds*

👛 *Carteira atual:* *${perfil.golds}$ Golds*
🏦 *Cofre do Banco:* *${cofre[infoCofre.chave]}$ Golds*`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            salvarBancoRpg(bancoRpg)
            salvarCofre(cofre)

            return sock.sendMessage(jid, {
                text:
`🏦 *COFRE DO BANCO — @${numAutor}*

👛 *Carteira (mão):* *${perfil.golds}$ Golds*
🏦 *Banco (protegido):* *${infoCofre.saldo}$ Golds*
💎 *Patrimônio total:* *${perfil.golds + infoCofre.saldo}$ Golds*

*Atalhos rápidos:*
• \`/deposita <valor | tudo>\`
• \`/sacar <valor | tudo>\`
• \`/banco\``,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /BANCO:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Não consegui acessar o sistema do banco agora."
            }, { quoted: msg })
        }
    }
}