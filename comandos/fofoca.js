const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

function escolher(lista) {
    return lista[Math.floor(Math.random() * lista.length)]
}

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

const MODELOS_FOFOCA = [
    (a, b) => `Flagraram @${a} mandando áudio de 4 minutos para @${b} às 3h da madrugada e apagando antes de visualizar! 👀📱`,
    (a, b) => `Fontes seguras confirmaram que @${a} deve 50 reais no Pix para @${b} desde o mês passado e tá fingindo demência! 💸🏃‍♂️`,
    (a, b) => `Disseram por aí que @${a} e @${b} combinaram de falar mal de todo mundo no privado, mas esqueceram de silenciar as notificações! 🤫🔥`,
    (a, b) => `Vazou nos bastidores que @${a} tava treinando no espelho como pedir @${b} em casamento no \`/casar\`! 💍😳`,
    (a, b) => `A câmera de segurança do grupo pegou @${a} tentando roubar os golds de @${b} escondido no meio da noite! 🕵️‍♂️🪙`,
    (a, b) => `Estão comentando que @${a} salvou o contato de @${b} como *"Amor da Minha Vida ❤️"* e disfarçou dizendo que era aposta! 📱😂`,
    (a, b) => `Urgente! @${a} visualizou a mensagem de @${b}, digitou por 12 minutos seguidos e no final mandou só um *"kkk"*! 💀💬`,
    (a, b) => `O plantão da fofoca descobriu que @${a} e @${b} estão planejando um assalto ao banco do bot sem dividir a bolada com o resto do grupo! 🏦🚨`
]

module.exports = {
    nome: "fofoca",
    descricao: "Solta uma fofoca aleatória envolvendo membros do grupo.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            if (!jid.endsWith("@g.us")) {
                return sock.sendMessage(jid, {
                    text: "📰 O comando `/fofoca` só funciona em grupos!"
                }, { quoted: msg })
            }

            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const contextInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const mencionado =
                contextInfo.mentionedJid?.[0] ||
                contextInfo.participant ||
                null

            const grupo = await obterMetadataGrupoRapido(sock, jid)
            const botNum = extrairNumero(sock.user?.id || "")

            const membrosValidos = (grupo?.participants || [])
                .map(p => p.id || p.jid)
                .filter(id => id && extrairNumero(id) && extrairNumero(id) !== botNum)

            if (membrosValidos.length < 2) {
                return sock.sendMessage(jid, {
                    text: "📰 Precisa ter pelo menos 2 membros no grupo para rolar fofoca!"
                }, { quoted: msg })
            }

            let pessoa1 = mencionado || escolher(membrosValidos)
            const candidatos2 = membrosValidos.filter(m => extrairNumero(m) !== extrairNumero(pessoa1))
            let pessoa2 = candidatos2.length ? escolher(candidatos2) : autor

            const tag1 = String(pessoa1).split("@")[0].split(":")[0]
            const tag2 = String(pessoa2).split("@")[0].split(":")[0]

            const textoFofoca = escolher(MODELOS_FOFOCA)(tag1, tag2)
            const edicao = Math.floor(Math.random() * 900) + 100

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   📰 *𝐏𝐋𝐀𝐍𝐓𝐀̃𝐎 𝐃𝐀 𝐅𝐎𝐅𝐎𝐂𝐀* 🗣️
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 🔥 *Edição Extra #${edicao}*
│
├ 💬 ${textoFofoca}
│
├ 🤫 _Fonte: Vozes da cabeça da Hu Tao_
╰━━━•❅•°•❈•°•❅•━━━╯`

            await sock.sendMessage(jid, {
                text: legenda,
                mentions: Array.from(new Set([pessoa1, pessoa2]))
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /FOFOCA:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ A fofoca era tão pesada que travou o jornal agora!"
            }, { quoted: msg })
        }
    }
}