const fs = require("fs")
const path = require("path")

function carregarImagemLoja() {
    const candidatos = [
        "./midia/loja.jpg",
        "./midia/loja.png",
        "./midia/loja.webp",
        "./midia/menurpg.jpg",
        "./midia/menurpg.png"
    ]
    for (const p of candidatos) {
        if (fs.existsSync(p)) return fs.readFileSync(p)
    }
    return null
}

module.exports = {
    nome: "loja",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const autor = msg.key.participantAlt || msg.key.participant || jid

        await sock.sendMessage(jid, {
            react: { text: "🛍️", key: msg.key }
        })

        const textoLoja =
`🛍️ *Loja Da HutaoBot-MD* 🎁

『 *PRODUTOS* 』

× *ESCUDO* 🛡️
• *Comando:* /comprar escudo
• *Valor:* *50 Golds* 💰
• *Vantagens:* Protege contra tentativas de roubo de golds.

× *CACHAÇA* 🍺
• *Comando:* /comprar cachaca
• *Valor:* *50 Golds* 💰
• *Vantagens:* Aumenta chances de sucesso em ações/roubos do RPG.

× *VINGANÇA* 🩸
• *Comando:* /comprar vingancagold
• *Valor:* *50 Golds* 💰
• *Vantagens:* Usado para vingar golds de quem te roubou.

× *PICARETA* ⛏️
• *Comando:* /comprar picareta
• *Valor:* *A partir de 80 Golds* 💰
• *Vantagens:* Evolui sua picareta para ganhar mais golds no */minerar* (veja */infopicareta*).`

        const imagemLoja = carregarImagemLoja()

        if (imagemLoja) {
            await sock.sendMessage(jid, {
                image: imagemLoja,
                caption: textoLoja,
                mentions: [autor]
            })
        } else {
            await sock.sendMessage(jid, {
                text: textoLoja,
                mentions: [autor]
            })
        }
    }
}