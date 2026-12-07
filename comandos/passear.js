const {
    CATALOGO_PETS,
    extrairNumeroPet,
    obterPetUsuario,
    atualizarPetUsuario,
    xpParaProximoNivel
} = require("../database/petHelper")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")

const DURACAO_PASSEIO_MS = 12 * 60 * 1000 // 12 minutos

function formatarRestante(ms) {
    const totalSeg = Math.max(1, Math.ceil(ms / 1000))
    const min = Math.floor(totalSeg / 60)
    const seg = totalSeg % 60
    if (min > 0 && seg > 0) return `${min}min ${seg}s`
    if (min > 0) return `${min}min`
    return `${seg}s`
}

function resolverPerfil(banco, usuario, num, agora) {
    for (const [k, v] of Object.entries(banco)) {
        const n = extrairNumeroPet(k)
        if (k === usuario || (num && n === num)) {
            banco[k] = normalizarPerfil(v, agora)
            return banco[k]
        }
    }
    return obterJogador(banco, usuario, agora)
}

module.exports = {
    nome: "passear",
    descricao: "Envia o pet para explorar por 12 minutos e resgata uma recompensa aleatória.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroPet(autor)
            const agora = Date.now()

            const pet = obterPetUsuario(num, true)
            if (!pet) {
                return sock.sendMessage(jid, {
                    text: `🐾 @${num}, você ainda não tem um pet! Adote um com \`/adotarpet\`.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            // Se já estiver em passeio
            if (pet.passeioInicio > 0) {
                const duracao = pet.passeioDuracaoMs || DURACAO_PASSEIO_MS
                const fimPasseio = pet.passeioInicio + duracao

                if (agora < fimPasseio) {
                    return sock.sendMessage(jid, {
                        text: `🧭 @${num}, *${pet.apelido}* ainda está explorando! Ele volta em *${formatarRestante(fimPasseio - agora)}*.`,
                        mentions: [autor]
                    }, { quoted: msg })
                }

                // Passeio concluído: sorteia recompensa
                const rolagem = Math.random()
                let detalheRecompensa = ""

                if (rolagem < 0.45) {
                    const goldsExtras = 35 + Math.floor(Math.random() * 66) // 35 a 100 golds
                    const banco = lerBancoRpg()
                    const perfil = resolverPerfil(banco, autor, num, agora)
                    perfil.golds = Number(perfil.golds || 0) + goldsExtras
                    salvarBancoRpg(banco)

                    atualizarPetUsuario(num, (p) => {
                        p.passeioInicio = 0
                        p.passeioDuracaoMs = 0
                        p.xp += 20
                        p.felicidade = Math.min(100, p.felicidade + 10)
                        return p
                    })
                    detalheRecompensa = `🪙 Encontrou *+${goldsExtras} golds* perdidos na trilha e ganhou *+20 XP*!`
                } else if (rolagem < 0.75) {
                    const res = atualizarPetUsuario(num, (p) => {
                        p.passeioInicio = 0
                        p.passeioDuracaoMs = 0
                        p.fome = Math.min(100, p.fome + 35)
                        p.felicidade = Math.min(100, p.felicidade + 12)
                        p.xp += 15
                        return p
                    })
                    detalheRecompensa = `🍖 Achou comida/ração pelo caminho (*+35% fome*, *+15 XP*)! Fome atual: *${res.pet.fome}%*.`
                } else {
                    const xpBonus = 45 + Math.floor(Math.random() * 26) // 45 a 70 XP
                    const res = atualizarPetUsuario(num, (p) => {
                        p.passeioInicio = 0
                        p.passeioDuracaoMs = 0
                        p.xp += xpBonus
                        p.felicidade = Math.min(100, p.felicidade + 15)
                        return p
                    })
                    const proxXp = xpParaProximoNivel(res.pet.level)
                    detalheRecompensa = `⚡ Teve uma aventura intensa e ganhou *+${xpBonus} XP*! Agora está *Lv. ${res.pet.level}* (${res.pet.xp}/${proxXp} XP).`
                }

                const spec = CATALOGO_PETS[pet.especie]
                return sock.sendMessage(jid, {
                    text:
`🧭🎉 *${pet.apelido.toUpperCase()} VOLTOU DO PASSEIO!* 🎉🧭

${spec.emoji} *@${num}* recebeu o relatório da exploração:
• ${detalheRecompensa}`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            // Inicia um novo passeio
            atualizarPetUsuario(num, (p) => {
                p.passeioInicio = agora
                p.passeioDuracaoMs = DURACAO_PASSEIO_MS
                p.fome = Math.max(0, p.fome - 10)
                return p
            })

            const spec = CATALOGO_PETS[pet.especie]
            await sock.sendMessage(jid, {
                text:
`🧭 ${spec.emoji} *@${num}* enviou *${pet.apelido}* para explorar!
• *Duração:* *12 minutos*
• Quando o tempo acabar, digite \`/passear\` novamente para resgatar a recompensa!`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /PASSEAR:", err)
        }
    }
}