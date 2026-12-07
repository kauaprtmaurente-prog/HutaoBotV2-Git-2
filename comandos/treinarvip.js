const fs = require("fs")
const path = require("path")
const { verificarAcessoVip } = require("../database/vipHelper")
const { extrairNumeroRpg } = require("../database/rpgHelper")
const {
    CATALOGO_PETS,
    obterPetUsuario,
    adicionarXpPet,
    xpParaProximoNivel,
    obterEstagioPet,
    calcularBonusTrabalhoPct
} = require("../database/petHelper")

const ARQUIVO_COOLDOWN = path.resolve(__dirname, "..", "database", "cooldown_treinarvip.json")
const COOLDOWN_MS = 30 * 60 * 1000 // 30 minutos
const XP_TREINO_VIP = 75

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
        console.log("ERRO AO SALVAR COOLDOWN TREINARVIP:", err.message)
    }
}

function formatarTempo(ms) {
    const totalSeg = Math.max(1, Math.ceil(ms / 1000))
    const minutos = Math.floor(totalSeg / 60)
    const segundos = totalSeg % 60
    if (minutos > 0 && segundos > 0) return `${minutos}min ${segundos}s`
    if (minutos > 0) return `${minutos}min`
    return `${segundos}s`
}

module.exports = {
    nome: "treinarvip",
    descricao: "Treino intensivo VIP gratuito que dá muito XP ao pet.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroRpg(autor) || String(autor).split("@")[0].split(":")[0]

            const acesso = await verificarAcessoVip(sock, msg)
            if (!acesso.vip) {
                return sock.sendMessage(jid, {
                    text: "🔒 O comando `/treinarvip` é exclusivo para quem tem *VIP*."
                }, { quoted: msg })
            }

            const petAtual = obterPetUsuario(num, true)
            if (!petAtual) {
                return sock.sendMessage(jid, {
                    text: `🐾 @${num}, você ainda não tem um pet! Adote um com \`/adotarpet\`.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const agora = Date.now()
            const cooldowns = carregarJson(ARQUIVO_COOLDOWN, {})
            const fimCd = Number(cooldowns[num] || 0)

            if (fimCd > agora) {
                return sock.sendMessage(jid, {
                    text: `⏳ @${num}, o treino VIP do seu pet recarrega em *${formatarTempo(fimCd - agora)}*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            cooldowns[num] = agora + COOLDOWN_MS
            salvarJson(ARQUIVO_COOLDOWN, cooldowns)

            const res = adicionarXpPet(num, XP_TREINO_VIP, {
                deltaFome: -5,
                deltaFelicidade: 12
            })

            const spec = CATALOGO_PETS[res.pet.especie]
            const estagio = obterEstagioPet(res.pet.level)
            const bonusAtual = calcularBonusTrabalhoPct(res.pet)
            const proxXp = xpParaProximoNivel(res.pet.level)
            const avisoUp = res.subiuNivel
                ? `\n├ 🆙 *LEVEL UP!* *${res.pet.apelido}* subiu do *Lv. ${res.nivelAnterior}* para o *Lv. ${res.novoNivel}*!`
                : ""

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🐾⭐ *𝐓𝐑𝐄𝐈𝐍𝐎 𝐈𝐍𝐓𝐄𝐍𝐒𝐈𝐕𝐎 𝐕𝐈𝐏* ⭐🐾
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Treinador(a):* @${num}
├ ${spec.emoji} *Pet:* *${res.pet.apelido}* (${estagio.nome})
├ ⚡ *Ganho VIP:* *+${XP_TREINO_VIP} XP* (Grátis!)${avisoUp}
├ ⭐ *Level:* Lv. ${res.pet.level} (${res.pet.xp}/${proxXp} XP)
├ 🍖 *Fome:* *${res.pet.fome}%* | 💖 *Felicidade:* *${res.pet.felicidade}%*
├ 💰 *Bônus /trabalhar:* *+${bonusAtual}%*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /TREINARVIP:", err)
        }
    }
}