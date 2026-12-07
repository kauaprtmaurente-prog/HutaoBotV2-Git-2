module.exports = {
    nome: "infocmd",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        const texto =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            ""

        const args =
            texto.split(" ")

        const comando =
            args[1]?.toLowerCase()

        // ====================
        // MENU DE AJUDA
        // ====================

        if (!comando) {

            return sock.sendMessage(jid, {
                text:
`┏══════•❃༺✿༻❃•══════┓
├✯ 𝐂𝐄𝐍𝐓𝐑𝐀𝐋 𝐃𝐄 𝐀𝐉𝐔𝐃𝐀
│
├📚 Consulte:
│
├➤ /infocmd mute
├➤ /infocmd adv
├➤ /infocmd ban
├➤ /infocmd promover
├➤ /infocmd rebaixar
├➤ /infocmd nick
├➤ /infocmd check
├➤ /infocmd admins
├➤ /infocmd conselho
├➤ /infocmd ping
├➤ /infocmd status
│
├💡 Exemplo:
│ /infocmd mute
┗══════•❃༺✿༻❃•══════┛`
            })

        }

        // ====================
        // MUTE
        // ====================

        if (comando === "mute") {

            return sock.sendMessage(jid, {
                text:
`🔇 𝐌𝐔𝐓𝐄

Função:
Silencia um membro.

Exemplos:

/mute @usuario 30s
/mute @usuario 10m
/mute @usuario 2h
/mute @usuario 3d
/mute @usuario 1w

Tempos:

s = segundos
m = minutos
h = horas
d = dias
w = semanas`
            })

        }

        // ====================
        // ADV
        // ====================

        if (comando === "adv") {

            return sock.sendMessage(jid, {
                text:
`⚠️ 𝐀𝐃𝐕

Função:
Aplica uma advertência.

Exemplo:

/adv @usuario

Após 3 advertências
o usuário é removido automaticamente.`
            })

        }

        // ====================
        // BAN
        // ====================

        if (comando === "ban") {

            return sock.sendMessage(jid, {
                text:
`⛔ 𝐁𝐀𝐍

Função:
Remove um membro do grupo.

Exemplo:

/ban @usuario

ou

Responda a mensagem:

/ban`
            })

        }

        // ====================
        // PROMOVER
        // ====================

        if (comando === "promover") {

            return sock.sendMessage(jid, {
                text:
`👑 𝐏𝐑𝐎𝐌𝐎𝐕𝐄𝐑

Função:
Torna um membro administrador.

Exemplo:

/promover @usuario

ou

Responda:

/promover`
            })

        }

        // ====================
        // REBAIXAR
        // ====================

        if (comando === "rebaixar") {

            return sock.sendMessage(jid, {
                text:
`📉 𝐑𝐄𝐁𝐀𝐈𝐗𝐀𝐑

Função:
Remove o cargo de administrador.

Exemplo:

/rebaixar @usuario

ou

Responda:

/rebaixar`
            })

        }

        // ====================
        // NICK
        // ====================

        if (comando === "nick") {

            return sock.sendMessage(jid, {
                text:
`🩸 𝐍𝐈𝐂𝐊

Função:
Cria diversos estilos de fonte.

Exemplo:

/nick Hutao

Depois escolha
o número desejado.`
            })

        }

        // ====================
        // CHECK
        // ====================

        if (comando === "check") {

            return sock.sendMessage(jid, {
                text:
`📊 𝐂𝐇𝐄𝐂𝐊

Função:
Mostra informações do usuário.

Exemplos:

/check

/check @usuario

Responda alguém:

/check`
            })

        }

        // ====================
        // ADMINS
        // ====================

        if (comando === "admins") {

            return sock.sendMessage(jid, {
                text:
`👑 𝐀𝐃𝐌𝐈𝐍𝐒

Função:
Marca todos os administradores do grupo.

Exemplo:

/admins`
            })

        }

        // ====================
        // CONSELHO
        // ====================

        if (comando === "conselho") {

            return sock.sendMessage(jid, {
                text:
`🦋 𝐂𝐎𝐍𝐒𝐄𝐋𝐇𝐎

Função:
Receba um conselho aleatório da Hu Tao.

Exemplo:

/conselho`
            })

        }

        // ====================
        // PING
        // ====================

        if (comando === "ping") {

            return sock.sendMessage(jid, {
                text:
`🏓 𝐏𝐈𝐍𝐆

Função:
Mostra latência, memória e uptime.

Exemplo:

/ping`
            })

        }

        // ====================
        // STATUS
        // ====================

        if (comando === "status") {

            return sock.sendMessage(jid, {
                text:
`📈 𝐒𝐓𝐀𝐓𝐔𝐒

Função:
Mostra estatísticas do HutaoBot.

Exemplo:

/status`
            })

        }

        return sock.sendMessage(jid, {
            text:
`❌ Comando não encontrado.

Use:

/infocmd`
        })

    }
}