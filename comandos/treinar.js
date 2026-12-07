const {
    CATALOGO_PETS,
    extrairNumeroPet,
    obterPetUsuario,
    adicionarXpPet,
    xpParaProximoNivel,
    calcularBonusTrabalhoPct
} = require("../database/petHelper")

const COOLDOWN_TREINO_MS = 2 * 60 * 1000 // 2 minutos

module.exports = {
    nome: "treinar",
    descricao: "Treina o pet para ganhar XP, evoluir de level e aumentar seu bônus.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroPet(autor)
            const agora = Date.now()

            const petAtual = obterPetUsuario(num)
            if (!petAtual) {
                return sock.sendMessage(jid, {
                    text: `🐾 @${num}, você ainda não tem um pet! Use \`/adotarpet\` primeiro.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const tempoPassado = agora - Number(petAtual.ultimoTreino || 0)
            if (tempoPassado < COOLDOWN_TREINO_MS) {
                const segRestantes = Math.ceil((COOLDOWN_TREINO_MS - tempoPassado) / 1000)
                return sock.sendMessage(jid, {
                    text: `⏳ @${num}, *${petAtual.apelido}* está descansando do treino! Aguarde *${segRestantes}s*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            if (petAtual.fome < 15) {
                return sock.sendMessage(jid, {
                    text: `🍖 @${num}, *${petAtual.apelido}* está com muita fome (${petAtual.fome}%) para treinar! Use \`/alimentar\` primeiro.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const xpBase = 30 + Math.floor(Math.random() * 21) // 30 a 50 XP
            const res = adicionarXpPet(num, xpBase, {
                deltaFome: -15,
                deltaFelicidade: 8,
                ultimoTreino: agora
            })

            const spec = CATALOGO_PETS[res.pet.especie]
            const bonusAtual = calcularBonusTrabalhoPct(res.pet)
            const proxXp = xpParaProximoNivel(res.pet.level)
            const avisoUp = res.subiuNivel
                ? `\n🎉🆙 *SUBIU DE NÍVEL!* *${res.pet.apelido}* agora é *Lv. ${res.novoNivel}* (era Lv. ${res.nivelAnterior})!`
                : ""

            await sock.sendMessage(jid, {
                text:
`⚡ ${spec.emoji} *@${num}* treinou *${res.pet.apelido}*! (+${xpBase} XP)${avisoUp}
• *Level:* Lv. ${res.pet.level} (${res.pet.xp}/${proxXp} XP)
• *Fome:* ${res.pet.fome}% | *Felicidade:* ${res.pet.felicidade}%
• *Bônus /trabalhar:* *+${bonusAtual}%*`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /TREINAR:", err)
        }
    }
}