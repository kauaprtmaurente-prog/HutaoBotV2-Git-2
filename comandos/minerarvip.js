const fs = require("fs")
const path = require("path")
const { verificarAcessoVip } = require("../database/vipHelper")
const {
    UMA_HORA_MS,
    lerBancoRpg,
    salvarBancoRpg,
    obterJogador,
    obterPicareta,
    extrairNumeroRpg
} = require("../database/rpgHelper")
const {
    CATALOGO_PETS,
    obterPetUsuario,
    calcularBonusTrabalhoPct
} = require("../database/petHelper")

const ARQUIVO_MINA_VIP = path.resolve(__dirname, "..", "database", "mineracoes_vip.json")
const LIMITE_VIP_HORA = 2
const BONUS_VIP_PCT = 40

const MINAS_VIP = [
    "Jazida Real da Hu Tao",
    "Veio de Cristal Estelar",
    "Câmara Dourada do Submundo",
    "Abismo de Obsidiana Radiante"
]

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
        console.log("ERRO AO SALVAR MINERACOES VIP:", err.message)
    }
}

function formatarRestante(ms) {
    const totalSeg = Math.max(1, Math.ceil(ms / 1000))
    const minutos = Math.floor(totalSeg / 60)
    const segundos = totalSeg % 60
    if (minutos > 0 && segundos > 0) return `${minutos}m e ${segundos}s`
    if (minutos > 0) return `${minutos} minuto(s)`
    return `${segundos} segundo(s)`
}

module.exports = {
    nome: "minerarvip",
    descricao: "Mineração exclusiva VIP com +40% de golds (2x por hora).",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroRpg(autor) || String(autor).split("@")[0].split(":")[0]

            const acesso = await verificarAcessoVip(sock, msg)
            if (!acesso.vip) {
                return sock.sendMessage(jid, {
                    text: "🔒 O comando `/minerarvip` é exclusivo para quem tem *VIP*."
                }, { quoted: msg })
            }

            await sock.sendMessage(jid, {
                react: { text: "💎", key: msg.key }
            })

            const agora = Date.now()
            const registrosVip = carregarJson(ARQUIVO_MINA_VIP, {})
            const listaAtual = Array.isArray(registrosVip[num])
                ? registrosVip[num].map(Number).filter(ts => Number.isFinite(ts) && (agora - ts) < UMA_HORA_MS)
                : []

            if (listaAtual.length >= LIMITE_VIP_HORA) {
                const maisAntiga = Math.min(...listaAtual)
                const espera = UMA_HORA_MS - (agora - maisAntiga)
                registrosVip[num] = listaAtual
                salvarJson(ARQUIVO_MINA_VIP, registrosVip)

                return sock.sendMessage(jid, {
                    text: `⏳ @${num}, suas *${LIMITE_VIP_HORA} minerações VIP* da hora acabaram! Volte em *${formatarRestante(espera)}*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const banco = lerBancoRpg()
            const perfil = obterJogador(banco, autor, agora)
            const picareta = obterPicareta(perfil.nivelPicareta)

            const baseGold = Math.floor(Math.random() * (picareta.maxGold - picareta.minGold + 1)) + picareta.minGold
            const goldVip = Math.round(baseGold * (BONUS_VIP_PCT / 100))

            const pet = obterPetUsuario(num)
            const bonusPetPct = pet ? Math.max(5, Math.round(calcularBonusTrabalhoPct(pet) / 2)) : 0
            const goldPet = pet ? Math.round(baseGold * (bonusPetPct / 100)) : 0

            const totalGanho = baseGold + goldVip + goldPet
            perfil.golds = Number(perfil.golds || 0) + totalGanho
            salvarBancoRpg(banco)

            listaAtual.push(agora)
            registrosVip[num] = listaAtual
            salvarJson(ARQUIVO_MINA_VIP, registrosVip)

            const restantes = LIMITE_VIP_HORA - listaAtual.length
            const mina = MINAS_VIP[Math.floor(Math.random() * MINAS_VIP.length)]
            const specPet = pet ? CATALOGO_PETS[pet.especie] : null
            const linhaPet = pet && specPet
                ? `\n├ 🐾 *Pet (${pet.apelido}):* +${goldPet.toLocaleString("pt-BR")} golds (+${bonusPetPct}%)`
                : ""

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   💎⭐ *𝐌𝐈𝐍𝐄𝐑𝐀𝐂̧𝐀̃𝐎 𝐕𝐈𝐏* ⛏️
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Minerador VIP:* @${num}
├ ⛏️ *Picareta:* *#${picareta.numero} ${picareta.nome}*
├ 🗺️ *Local:* *${mina}*
├ 💰 *Ganho total:* *+${totalGanho.toLocaleString("pt-BR")} golds*
├ ⭐ *Bônus VIP (+${BONUS_VIP_PCT}%):* +${goldVip.toLocaleString("pt-BR")} golds${linhaPet}
├ 👛 *Saldo atual:* *${perfil.golds.toLocaleString("pt-BR")} golds*
├ 🔢 *Chances VIP na hora:* *${restantes}/${LIMITE_VIP_HORA}*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /MINERARVIP:", err)
        }
    }
}