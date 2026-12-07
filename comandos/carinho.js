const {
    CATALOGO_PETS,
    extrairNumeroPet,
    obterPetUsuario,
    adicionarXpPet,
    xpParaProximoNivel
} = require("../database/petHelper")

const COOLDOWN_CARINHO_MS = 3 * 60 * 1000 // 3 minutos

module.exports = {
    nome: "carinho",
    descricao: "Faz carinho ou brinca com o pet de graça para subir felicidade e ganhar XP leve.",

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

            const passado = agora - Number(pet.ultimoCarinho || 0)
            if (passado < COOLDOWN_CARINHO_MS) {
                const seg = Math.ceil((COOLDOWN_CARINHO_MS - passado) / 1000)
                return sock.sendMessage(jid, {
                    text: `💖 @${num}, *${pet.apelido}* já recebeu carinho agora há pouco! Tente novamente em *${seg}s*.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const xpGanho = 12
            const res = adicionarXpPet(num, xpGanho, {
                deltaFelicidade: 15,
                ultimoCarinho: agora
            })

            const spec = CATALOGO_PETS[res.pet.especie]
            const proxXp = xpParaProximoNivel(res.pet.level)
            const upTexto = res.subiuNivel
                ? `\n🆙 *LEVEL UP!* *${res.pet.apelido}* avançou para o *Lv. ${res.novoNivel}*!`
                : ""

            await sock.sendMessage(jid, {
                text:
`💖 ${spec.emoji} *@${num}* fez carinho e brincou com *${res.pet.apelido}*! (+${xpGanho} XP)${upTexto}
• *Felicidade:* *${res.pet.felicidade}%*
• *Level:* Lv. ${res.pet.level} (${res.pet.xp}/${proxXp} XP)`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /CARINHO:", err)
        }
    }
}