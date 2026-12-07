const { verificarAcessoVip } = require("../database/vipHelper")

module.exports = {
    nome: "menuvip",
    descricao: "Exibe o menu exclusivo de comandos VIP.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = String(autor).split("@")[0].split(":")[0]

            const acesso = await verificarAcessoVip(sock, msg)
            if (!acesso.vip) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🔒 *𝐀́𝐑𝐄𝐀 𝐄𝐗𝐂𝐋𝐔𝐒𝐈𝐕𝐀 𝐕𝐈𝐏* ⭐
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ @${num}, você ainda não possui acesso *VIP*!
├ ✦ Fale com o dono do bot para liberar o VIP
│   para você ou para este grupo.
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const seloOrigem =
                acesso.motivo === "dono"
                    ? "👑 Dono(a) do Bot"
                    : acesso.motivo === "grupo"
                        ? "🏰 Grupo VIP"
                        : "⭐ VIP Individual"

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   ⭐👑 *𝐌𝐄𝐍𝐔 𝐕𝐈𝐏 𝐃𝐀 𝐇𝐔 𝐓𝐀𝐎* 👑⭐
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Membro:* @${num}
├ 🎫 *Status:* *${seloOrigem}*
│
├ 💰 *𝐄𝐂𝐎𝐍𝐎𝐌𝐈𝐀 & 𝐑𝐏𝐆 𝐕𝐈𝐏*
│  ├ 🎁 \`/dailyvip\` — Recompensa diária VIP
│  ├ ⛏️ \`/minerarvip\` — Mina dourada (+40% golds)
│  ├ 🎰 \`/roletavip\` — Roleta de prêmios VIP
│  └ 🐾 \`/treinarvip\` — Treino intensivo do pet
│
├ 🎉 *𝐃𝐈𝐕𝐄𝐑𝐒𝐀̃𝐎 & 𝐆𝐑𝐔𝐏𝐎 𝐕𝐈𝐏*
│  ├ 📢 \`/hidetag <texto>\` — Aviso marcando todos
│  ├ 💘 \`/shipvip @p1 @p2\` — Teste de amor supremo
│  └ 👻 \`/oraculo <pergunta>\` — Resposta mística da Hu Tao
│
├ 👑 *𝐂𝐎𝐌𝐀𝐍𝐃𝐎𝐒 𝐃𝐎 𝐃𝐎𝐍𝐎*
│  ├ ⭐ \`/addvip\` — Dá VIP ao grupo ou \`@pessoa\`
│  └ ❌ \`/removervip\` — Remove VIP do grupo ou \`@pessoa\`
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /MENUVIP:", err)
        }
    }
}