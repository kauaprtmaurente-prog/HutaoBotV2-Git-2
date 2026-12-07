const { verificarDonoMensagem } = require("../database/donoHelper")

module.exports = {
    nome: "menudono",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const ehDono = await verificarDonoMensagem(sock, msg)

        if (!ehDono) {
            return await sock.sendMessage(
                jid,
                { text: "❌ Apenas o dono do bot pode usar este menu." },
                { quoted: msg }
            )
        }

        const menu =
`╭━━━〔 👑 PAINEL DO DONO 〕━━━╮

╭━━━〔 👑 DONOS & PREMIUM 〕━━━╮
│ 👑 /adddono @alguem — Adicionar dono do bot
│ 👑 /removerdono @alguem — Remover dono extra
│ 💎 /addpremium — Ativar VIP no grupo
│ 💎 /removepremium — Remover VIP do grupo
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 ⚙️ SISTEMA & FILTROS 〕━━━╮
│ ⚙️ /onadv / /offadv — Sistema de advs
│ ⚙️ /onbv / /offbv — Boas-vindas
│ ⚙️ /onpalavrao / /offpalavrao — Palavrões
│ ⚙️ /antilink / /link — Anti-link
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 🧭 CONTROLE & DIAGNÓSTICO 〕━━━╮
│ 🛡️ /menuadm — Abrir painel de ADMs
│ ⚔️ /menurpg — Abrir painel RPG
│ 👑 /menudono — Abrir painel do dono
│ 📊 /infobot — Informações técnicas do bot
│ 📡 /status — Estado do sistema
│ ⚡ /ping — Latência / tempo de resposta
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━━━━━━━━━━━━━━━━━━━━━━╯
│ 🌸 Dono Supremo da Hutao
╰━━━━━━━━━━━━━━━━━━━━━━━━╯`

        await sock.sendMessage(
            jid,
            { text: menu },
            { quoted: msg }
        )
    }
}