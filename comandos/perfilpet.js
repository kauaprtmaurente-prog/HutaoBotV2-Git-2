const {
    CATALOGO_PETS,
    extrairNumeroPet,
    obterPetUsuario,
    xpParaProximoNivel,
    obterEstagioPet,
    obterTituloPet,
    calcularBonusTrabalhoPct,
    calcularDefesaRouboPct,
    carregarImagemPet
} = require("../database/petHelper")

function criarBarraXp(atual, total) {
    const pct = total > 0 ? Math.max(0, Math.min(1, atual / total)) : 0
    const cheios = Math.round(pct * 10)
    return "▰".repeat(cheios) + "▱".repeat(10 - cheios)
}

module.exports = {
    nome: "perfilpet",
    descricao: "Exibe o perfil, estágio, título, bônus e foto do seu pet ou do pet de alguém marcado.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid

            const ctx =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const alvo = ctx.mentionedJid?.[0] || ctx.participant || autor
            const numAlvo = extrairNumeroPet(alvo)
            const pet = obterPetUsuario(numAlvo, true)

            if (!pet) {
                const ehProprio = extrairNumeroPet(autor) === numAlvo
                return sock.sendMessage(jid, {
                    text: ehProprio
                        ? `🐾 @${numAlvo}, você ainda não adotou nenhum pet! Veja as opções com \`/adotarpet\`.`
                        : `🐾 @${numAlvo} não possui nenhum pet adotado no momento.`,
                    mentions: Array.from(new Set([autor, alvo].filter(Boolean)))
                }, { quoted: msg })
            }

            const spec = CATALOGO_PETS[pet.especie]
            const estagio = obterEstagioPet(pet.level)
            const titulo = obterTituloPet(pet)
            const proxXp = xpParaProximoNivel(pet.level)
            const barra = criarBarraXp(pet.xp, proxXp)
            const bonusTrab = calcularBonusTrabalhoPct(pet)
            const defesaRoubo = calcularDefesaRouboPct(pet)
            const avisoFome = pet.fome < 25
                ? "\n├ ⚠️ *Fome baixa (<25%):* Bônus reduzido pela metade! Use `/alimentar`."
                : ""

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   ${spec.emoji} *𝐏𝐄𝐑𝐅𝐈𝐋 𝐃𝐎 𝐏𝐄𝐓* 🐾
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Dono(a):* @${numAlvo}
├ 🏷️ *Nome:* *${pet.apelido}*
├ 🧬 *Espécie:* ${spec.nome}
├ ${estagio.emoji} *Estágio:* *${estagio.nome}*
├ 🎖️ *Título:* _${titulo}_
│
├ ⭐ *Level:* *Lv. ${pet.level}*
├ 📊 *XP:* \`[${barra}]\` *${pet.xp}/${proxXp}*
├ 🍖 *Fome:* *${pet.fome}%*
├ 💖 *Felicidade:* *${pet.felicidade}%*${avisoFome}
│
├ 💰 *Bônus /trabalhar:* *+${bonusTrab}%* de gold
├ 🛡️ *Defesa p/ roubo:* *+${defesaRoubo}%*
╰━━━•❅•°•❈•°•❅•━━━╯`

            const imagem = carregarImagemPet(pet.especie, pet.level)
            const mencoes = Array.from(new Set([autor, alvo].filter(Boolean)))

            if (imagem) {
                await sock.sendMessage(jid, {
                    image: imagem,
                    caption: legenda,
                    mentions: mencoes
                }, { quoted: msg })
            } else {
                await sock.sendMessage(jid, {
                    text: legenda,
                    mentions: mencoes
                }, { quoted: msg })
            }
        } catch (err) {
            console.log("ERRO NO COMANDO /PERFILPET:", err)
        }
    }
}