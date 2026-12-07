const {
    CATALOGO_PETS,
    extrairNumeroPet,
    obterPetUsuario,
    adicionarXpPet,
    xpParaProximoNivel,
    obterEstagioPet,
    calcularBonusTrabalhoPct
} = require("../database/petHelper")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")

const CUSTO_COMIDA = 25
const XP_ALIMENTAR = 25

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
    nome: "alimentar",
    descricao: "Alimenta seu pet com golds para subir fome, felicidade e XP.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroPet(autor)
            const agora = Date.now()

            const petAtual = obterPetUsuario(num, true)
            if (!petAtual) {
                return sock.sendMessage(jid, {
                    text: `🐾 @${num}, você ainda não tem um pet! Adote um com \`/adotarpet\`.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const banco = lerBancoRpg()
            const perfil = resolverPerfil(banco, autor, num, agora)
            perfil.golds = Number(perfil.golds || 0)

            if (perfil.golds < CUSTO_COMIDA) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text: `🍖 @${num}, a ração do pet custa *${CUSTO_COMIDA} golds* (você tem *${perfil.golds}$ Golds*).`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            perfil.golds -= CUSTO_COMIDA
            salvarBancoRpg(banco)

            const res = adicionarXpPet(num, XP_ALIMENTAR, {
                deltaFome: 25,
                deltaFelicidade: 10
            })

            const spec = CATALOGO_PETS[res.pet.especie]
            const estagio = obterEstagioPet(res.pet.level)
            const bonusAtual = calcularBonusTrabalhoPct(res.pet)
            const proxXp = xpParaProximoNivel(res.pet.level)
            const avisoUp = res.subiuNivel
                ? `\n├ 🆙 *LEVEL UP!* *${res.pet.apelido}* foi do *Lv. ${res.nivelAnterior}* p/ *Lv. ${res.novoNivel}*!`
                : ""

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🍖 ${spec.emoji} *𝐏𝐄𝐓 𝐀𝐋𝐈𝐌𝐄𝐍𝐓𝐀𝐃𝐎* 🐾
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Dono(a):* @${num}
├ 🏷️ *Pet:* *${res.pet.apelido}* (${estagio.nome})
├ 💸 *Gasto:* -${CUSTO_COMIDA} golds | *+${XP_ALIMENTAR} XP*${avisoUp}
├ ⭐ *Level:* Lv. ${res.pet.level} (${res.pet.xp}/${proxXp} XP)
├ 🍖 *Fome:* *${res.pet.fome}%* | 💖 *Felicidade:* *${res.pet.felicidade}%*
├ 💰 *Bônus /trabalhar:* *+${bonusAtual}%*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ALIMENTAR:", err)
        }
    }
}
