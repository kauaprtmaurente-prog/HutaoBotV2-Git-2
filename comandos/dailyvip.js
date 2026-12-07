const fs = require("fs")
const path = require("path")
const { verificarAcessoVip } = require("../database/vipHelper")
const {
    lerBancoRpg,
    salvarBancoRpg,
    obterJogador,
    extrairNumeroRpg
} = require("../database/rpgHelper")
const {
    obterPetUsuario,
    adicionarXpPet
} = require("../database/petHelper")

const ARQUIVO_COOLDOWN = path.resolve(__dirname, "..", "database", "cooldown_dailyvip.json")
const COOLDOWN_24H_MS = 24 * 60 * 60 * 1000
const GOLD_MIN = 600
const GOLD_MAX = 1500
const XP_PET_VIP = 45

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
        console.log("ERRO AO SALVAR COOLDOWN DAILYVIP:", err.message)
    }
}

function formatarTempo(ms) {
    const totalSeg = Math.max(1, Math.ceil(ms / 1000))
    const horas = Math.floor(totalSeg / 3600)
    const minutos = Math.floor((totalSeg % 3600) / 60)
    if (horas > 0 && minutos > 0) return `${horas}h ${minutos}min`
    if (horas > 0) return `${horas}h`
    return `${minutos}min`
}

module.exports = {
    nome: "dailyvip",
    descricao: "Resgata a recompensa diária exclusiva para membros/grupos VIP.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroRpg(autor) || String(autor).split("@")[0].split(":")[0]

            const acesso = await verificarAcessoVip(sock, msg)
            if (!acesso.vip) {
                return sock.sendMessage(jid, {
                    text: "🔒 O comando `/dailyvip` é exclusivo para quem tem *VIP*."
                }, { quoted: msg })
            }

            const agora = Date.now()
            const cooldowns = carregarJson(ARQUIVO_COOLDOWN, {})
            const fimCd = Number(cooldowns[num] || 0)

            if (fimCd > agora) {
                return sock.sendMessage(jid, {
                    text: `⏳ @${num}, você já resgatou seu *Daily VIP* hoje! Volte em *${formatarTempo(fimCd - agora)}*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const banco = lerBancoRpg()
            const perfil = obterJogador(banco, autor, agora)
            const premioGold = Math.floor(Math.random() * (GOLD_MAX - GOLD_MIN + 1)) + GOLD_MIN
            perfil.golds = Number(perfil.golds || 0) + premioGold
            salvarBancoRpg(banco)

            cooldowns[num] = agora + COOLDOWN_24H_MS
            salvarJson(ARQUIVO_COOLDOWN, cooldowns)

            let linhaPet = ""
            const pet = obterPetUsuario(num, true)
            if (pet) {
                const resPet = adicionarXpPet(num, XP_PET_VIP, { deltaFelicidade: 10 })
                linhaPet = `\n├ 🐾 *Pet (${resPet.pet.apelido}):* +${XP_PET_VIP} XP${resPet.subiuNivel ? ` (🆙 Lv.${resPet.novoNivel}!)` : ""}`
            }

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🎁⭐ *𝐃𝐀𝐈𝐋𝐘 𝐕𝐈𝐏 𝐑𝐄𝐒𝐆𝐀𝐓𝐀𝐃𝐎* ⭐🎁
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Membro VIP:* @${num}
├ 💰 *Recompensa:* *+${premioGold.toLocaleString("pt-BR")} golds*
├ 👛 *Carteira atual:* *${perfil.golds.toLocaleString("pt-BR")} golds*${linhaPet}
├ ⏳ *Próximo resgate:* *24h*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /DAILYVIP:", err)
        }
    }
}