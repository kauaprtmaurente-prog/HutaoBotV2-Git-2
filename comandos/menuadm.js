function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

module.exports = {
    nome: "menuadm",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const sender =
            msg.key.participantAlt ||
            msg.key.participant ||
            msg.key.remoteJid

        try {
            if (!jid.endsWith("@g.us")) {
                return await sock.sendMessage(
                    jid,
                    { text: "❌ O menu ADM só funciona dentro de grupos." },
                    { quoted: msg }
                )
            }

            const grupo = await sock.groupMetadata(jid)
            const numSender = extrairNumero(sender)

            const membro = (grupo.participants || []).find(p => {
                const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                if (campos.includes(sender)) return true
                const nums = campos.map(c => extrairNumero(c)).filter(Boolean)
                return Boolean(numSender && nums.includes(numSender))
            })

            const isAdmin =
                membro &&
                (
                    membro.admin === "admin" ||
                    membro.admin === "superadmin" ||
                    membro.admin === true ||
                    membro.isSuperAdmin === true
                )

            if (!isAdmin) {
                return await sock.sendMessage(
                    jid,
                    { text: "❌ Apenas administradores podem usar este menu." },
                    { quoted: msg }
                )
            }

            const menu =
`╭━━━〔 🛡️ PAINEL ADMINISTRATIVO 〕━━━╮

╭━━━〔 ⚠️ MODERAÇÃO 〕━━━╮
│ 🛡️ /adv — Advertir membro
│ 🛡️ /veradv — Consultar advertências
│ 🛡️ /mute — Silenciar membro
│ 🛡️ /unmute — Remover silêncio
│ 🛡️ /ban — Banir membro
│ 🛡️ /castigo — Aplicar castigo
│ 🛡️ /addfigban — Figurinha de banimento
│ 🛡️ /promover — Promover a ADM
│ 🛡️ /rebaixar — Rebaixar ADM
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 ⚙️ CONFIGURAÇÕES DO GRUPO 〕━━━╮
│ 🔧 /gpadms — Abrir grupo só p/ ADMs
│ 🔧 /gpmembros — Abrir grupo p/ membros
│ 🔧 /bloqueio — Bloquear recurso/comando
│ 🔧 /desbloqueio — Desbloquear recurso
│ 🔧 /antilink — Ativar anti-link
│ 🔧 /link — Desativar anti-link
│ 🔧 /onadv — Ativar sistema de advs
│ 🔧 /offadv — Desativar sistema de advs
│ 🔧 /onbv — Ativar boas-vindas
│ 🔧 /offbv — Desativar boas-vindas
│ 🔧 /onpalavrao — Ativar filtro palavrão
│ 🔧 /offpalavrao — Desativar filtro
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 📊 GERENCIAMENTO 〕━━━╮
│ 📋 /admins — Listar ADMs do grupo
│ 📋 /check — Checar dados/status
│ 📋 /rankativo — Membros mais ativos
│ 📋 /rankinativo — Membros menos ativos
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━━━━━━━━━━━━━━━━━━━━━━╯
│ 👑 Somente ADMs do Grupo
╰━━━━━━━━━━━━━━━━━━━━━━━━╯`

            await sock.sendMessage(
                jid,
                { text: menu },
                { quoted: msg }
            )
        } catch (erro) {
            console.log(erro)
            await sock.sendMessage(
                jid,
                { text: "❌ Erro ao abrir menu ADM." },
                { quoted: msg }
            )
        }
    }
}