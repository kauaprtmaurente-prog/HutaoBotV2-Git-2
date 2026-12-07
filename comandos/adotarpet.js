const {
    CATALOGO_PETS,
    extrairNumeroPet,
    obterPetUsuario,
    adotarPetUsuario
} = require("../database/petHelper")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    obterJogador
} = require("../database/rpgHelper")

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
    nome: "adotarpet",
    descricao: "Lista os pets RPG disponíveis ou adota um pet com golds.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const num = extrairNumeroPet(autor)
            const agora = Date.now()

            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const partes = textoBruto.trim().split(/\s+/)
            const escolha = (partes[1] || "").toLowerCase()
            const apelidoExtra = partes.slice(2).join(" ").trim() || null

            const petAtual = obterPetUsuario(num, true)

            if (!escolha || !CATALOGO_PETS[escolha]) {
                const linhasLista = Object.values(CATALOGO_PETS)
                    .map(p => `│ ${p.emoji} *${p.id}* — ${p.nome} (*${p.precoAdocao}g* | +${p.bonusBaseTrabalhoPct}% trab.)`)
                    .join("\n")

                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🐾 *𝐀𝐃𝐎𝐂̧𝐀̃𝐎 𝐃𝐄 𝐏𝐄𝐓𝐒 𝐑𝐏𝐆* 👻
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Como adotar:*
│   \`/adotarpet <nome> [apelido]\`
│
├ ✦ *Exemplo:*
│   \`/adotarpet dragaozinho Faisca\`
│
├ 🐾 *Pets disponíveis:*
${linhasLista}
│
├ 💡 *Evolução:* Lv.10 (Adulto) e Lv.25+ (Lendário)
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            if (petAtual) {
                return sock.sendMessage(jid, {
                    text: `🐾 @${num}, você já tem o pet *${petAtual.apelido}* (Lv. ${petAtual.level})! Use \`/perfilpet\` para ver seu companheiro.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const spec = CATALOGO_PETS[escolha]
            const banco = lerBancoRpg()
            const perfil = resolverPerfil(banco, autor, num, agora)
            perfil.golds = Number(perfil.golds || 0)

            if (perfil.golds < spec.precoAdocao) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text: `💰 @${num}, você precisa de *${spec.precoAdocao} golds* na carteira para adotar o *${spec.nome}* (saldo atual: *${perfil.golds}$ Golds*).`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            perfil.golds -= spec.precoAdocao
            salvarBancoRpg(banco)

            const adotado = adotarPetUsuario(num, spec.id, apelidoExtra)

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🎉🐾 *𝐍𝐎𝐕𝐎 𝐏𝐄𝐓 𝐀𝐃𝐎𝐓𝐀𝐃𝐎* 🐾🎉
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Dono(a):* @${num}
├ ${spec.emoji} *Pet:* *${adotado.apelido}* (${spec.nome})
├ 💸 *Custo:* -${spec.precoAdocao} golds
├ ⭐ *Nível inicial:* Lv. ${adotado.level} (Filhote)
├ 💰 *Bônus /trabalhar:* +${spec.bonusBaseTrabalhoPct}% (+${spec.bonusPorNivelPct}%/lv)
│
├ 💡 *Dica:* Use \`/nomepet <nome>\`, \`/perfilpet\`,
│   \`/alimentar\`, \`/treinar\` e \`/passear\`!
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ADOTARPET:", err)
        }
    }
}