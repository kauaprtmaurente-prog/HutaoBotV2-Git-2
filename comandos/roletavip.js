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

const ARQUIVO_COOLDOWN = path.resolve(__dirname, "..", "database", "cooldown_roletavip.json")
const COOLDOWN_2H_MS = 2 * 60 * 60 * 1000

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
        console.log("ERRO AO SALVAR COOLDOWN ROLETAVIP:", err.message)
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
    nome: "roletavip",
    descricao: "Gira a roleta VIP (a cada 2h) com prêmios em golds, escudo ou XP de pet.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroRpg(autor) || String(autor).split("@")[0].split(":")[0]

            const acesso = await verificarAcessoVip(sock, msg)
            if (!acesso.vip) {
                return sock.sendMessage(jid, {
                    text: "🔒 O comando `/roletavip` é exclusivo para quem tem *VIP*."
                }, { quoted: msg })
            }

            const agora = Date.now()
            const cooldowns = carregarJson(ARQUIVO_COOLDOWN, {})
            const fimCd = Number(cooldowns[num] || 0)

            if (fimCd > agora) {
                return sock.sendMessage(jid, {
                    text: `⏳ @${num}, a *Roleta VIP* recarrega em *${formatarTempo(fimCd - agora)}*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            cooldowns[num] = agora + COOLDOWN_2H_MS
            salvarJson(ARQUIVO_COOLDOWN, cooldowns)

            const banco = lerBancoRpg()
            const perfil = obterJogador(banco, autor, agora)
            perfil.golds = Number(perfil.golds || 0)

            const sorteio = Math.random()
            let premioTexto = ""
            let detalheExtra = ""

            if (sorteio < 0.45) {
                const gold = Math.floor(Math.random() * 901) + 400 // 400 a 1300
                perfil.golds += gold
                premioTexto = `💰 *+${gold.toLocaleString("pt-BR")} golds na carteira!*`
            } else if (sorteio < 0.75) {
                const jack = Math.floor(Math.random() * 1501) + 1500 // 1500 a 3000
                perfil.golds += jack
                premioTexto = `🎰🔥 *JACKPOT VIP! +${jack.toLocaleString("pt-BR")} golds!*`
            } else if (sorteio < 0.90) {
                perfil.escudo = true
                premioTexto = `🛡️ *Escudo Protetor ativado contra /roubar!*`
            } else {
                const pet = obterPetUsuario(num, true)
                if (pet) {
                    const resPet = adicionarXpPet(num, 60, { deltaFelicidade: 15 })
                    premioTexto = `🐾 *+${60} XP para ${resPet.pet.apelido}!*`
                    if (resPet.subiuNivel) {
                        detalheExtra = `\n├ 🆙 *O pet subiu para o Lv. ${resPet.novoNivel}!*`
                    }
                } else {
                    const bonus = 1000
                    perfil.golds += bonus
                    premioTexto = `💰 *+${bonus.toLocaleString("pt-BR")} golds (sem pet ativo)!*`
                }
            }

            salvarBancoRpg(banco)

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🎰⭐ *𝐑𝐎𝐋𝐄𝐓𝐀 𝐕𝐈𝐏* ⭐🎰
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Jogador VIP:* @${num}
├ 🎯 *Prêmio:* ${premioTexto}${detalheExtra}
├ 👛 *Carteira atual:* *${perfil.golds.toLocaleString("pt-BR")} golds*
├ ⏳ *Próximo giro:* *2h*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ROLETAVIP:", err)
        }
    }
}