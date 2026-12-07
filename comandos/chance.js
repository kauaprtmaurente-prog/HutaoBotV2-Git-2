function escolher(lista) {
    return lista[Math.floor(Math.random() * lista.length)]
}

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function gerarBarraProgresso(pct) {
    const blocosCheios = Math.round(pct / 10)
    const blocosVazios = 10 - blocosCheios
    return "█".repeat(blocosCheios) + "░".repeat(blocosVazios)
}

function comentarioHuTao(pct) {
    if (pct === 0) {
        return escolher([
            "👻 *Hu Tao:* Zero absoluto! Nem se eu fizer desconto no caixão isso acontece.",
            "⚰️ *Hu Tao:* 0%... Mais fácil um zumbi abrir conta poupança do que isso rolar.",
            "💀 *Hu Tao:* Esquece, nem nos meus livros do Além existe essa possibilidade!"
        ])
    }
    if (pct <= 20) {
        return escolher([
            "👻 *Hu Tao:* Olha... a chance é tão pequena que cabe numa caixa de fósforos. Boa sorte, vai precisar!",
            "🕯️ *Hu Tao:* Bem baixinha, viu? Já quer deixar meu cartão da Funerária Wangsheng guardado?",
            "😏 *Hu Tao:* Quase impossível, mas vai que o destino tropeça e te ajuda..."
        ])
    }
    if (pct <= 50) {
        return escolher([
            "🎲 *Hu Tao:* Meio a meio! Tá igual moeda girando no ar — pode dar bom ou virar história triste.",
            "👻 *Hu Tao:* Hmm, tem uma faísca aí, mas não canta vitória antes da hora não!",
            "🔥 *Hu Tao:* Tá na média! Depende mais da sua coragem do que da sorte."
        ])
    }
    if (pct <= 80) {
        return escolher([
            "✨ *Hu Tao:* Opa! Os espíritos estão soprando a seu favor hoje, aproveita!",
            "🔥 *Hu Tao:* Chance alta! Se der errado com essa porcentagem, a culpa é toda sua!",
            "😎 *Hu Tao:* Tá com moral hoje, hein? Vai sem medo que tá quase garantido!"
        ])
    }
    return escolher([
        "👑 *Hu Tao:* É PRATICAMENTE CERTEZA! Se não acontecer agora, eu fecho a funerária!",
        "🔥 *Hu Tao:* 100% de energia espiritual! Pode apostar todas as fichas que já é teu!",
        "🎉 *Hu Tao:* Os astros, os fantasmas e até o Zhongli concordaram com essa!"
    ])
}

module.exports = {
    nome: "chance",
    descricao: "Calcula a chance de algo acontecer com um comentário irônico da Hu Tao.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const autor =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const numAutor = extrairNumero(autor) || String(autor || "").split("@")[0].split(":")[0]
            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const pergunta = textoBruto
                .replace(/^\/chance\b/i, "")
                .trim()

            if (!pergunta) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🔮 *𝐎𝐑𝐀́𝐂𝐔𝐋𝐎 𝐃𝐀 𝐇𝐔 𝐓𝐀𝐎* 👻
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Como usar:*
│   \`/chance <sua pergunta>\`
│
├ ✦ *Exemplo:*
│   \`/chance de eu ficar rico hoje\`
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const pct = Math.floor(Math.random() * 101)
            const barra = gerarBarraProgresso(pct)
            const comentario = comentarioHuTao(pct)

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   🔮 *𝐌𝐄𝐃𝐈𝐃𝐎𝐑 𝐃𝐄 𝐂𝐇𝐀𝐍𝐂𝐄* 👻
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Consultor:* @${numAutor}
├ ❓ *Pergunta:* _"${pergunta}"_
│
├ 📊 *Probabilidade:* *${pct}%*
│   \`[${barra}]\`
│
├ ${comentario}
╰━━━•❅•°•❈•°•❅•━━━╯`

            await sock.sendMessage(jid, {
                text: legenda,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /CHANCE:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Os espíritos embaralharam as cartas agora. Tente de novo!"
            }, { quoted: msg })
        }
    }
}