const { verificarAcessoVip } = require("../database/vipHelper")
const { extrairNumeroRpg } = require("../database/rpgHelper")

const RESPOSTAS_ORACULO = [
    "👻 *Os espíritos da Funerária Wangsheng sussurram:* Com certeza absoluta! Pode ir sem medo!",
    "🔥 *As chamas fantasma brilham forte:* Sim, mas cuidado para não se empolgar demais...",
    "🦋 *As borboletas espectrais dizem:* As chances estão totalmente a seu favor hoje!",
    "💀 *A Hu Tao consultou o além-túmulo:* Melhor pensar duas vezes antes de fazer isso, hihi~",
    "🌙 *Os astros do submundo estão indecisos:* Pergunte novamente mais tarde, quando a lua subir!",
    "✨ *Sinal verde do além:* Vai dar muito bom, pode confiar na Diretora!",
    "🚫 *Os espíritos balançam a cabeça:* Nem tente! Hoje não é o dia para isso.",
    "💰 *Presságio dourado:* Isso aí vai te render bons frutos (ou pelo menos uma ótima história)!"
]

module.exports = {
    nome: "oraculo",
    descricao: "Consulta o oráculo místico da Hu Tao (exclusivo VIP).",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroRpg(autor) || String(autor).split("@")[0].split(":")[0]

            const acesso = await verificarAcessoVip(sock, msg)
            if (!acesso.vip) {
                return sock.sendMessage(jid, {
                    text: "🔒 O comando `/oraculo` é exclusivo para quem tem *VIP*."
                }, { quoted: msg })
            }

            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const pergunta = textoBruto.replace(/^\/or[aá]culo\s*/i, "").trim()
            if (!pergunta) {
                return sock.sendMessage(jid, {
                    text: "🔮 Faça uma pergunta para o Oráculo da Hu Tao!\n*Exemplo:* `/oraculo Vou ficar rico no RPG hoje?`"
                }, { quoted: msg })
            }

            const resposta = RESPOSTAS_ORACULO[Math.floor(Math.random() * RESPOSTAS_ORACULO.length)]

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🔮👻 *𝐎𝐑𝐀́𝐂𝐔𝐋𝐎 𝐃𝐀 𝐇𝐔 𝐓𝐀𝐎* 👻🔮
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Consulente VIP:* @${num}
├ ❓ *Pergunta:* _"${pergunta}"_
│
├ ${resposta}
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ORACULO:", err)
        }
    }
}