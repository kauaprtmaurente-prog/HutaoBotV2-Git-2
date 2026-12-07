module.exports = {
    nome: "menurpg",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const autor =
            msg.key.participantAlt ||
            msg.key.participant ||
            jid

        const numero = String(autor).split("@")[0].split(":")[0]

        await sock.sendMessage(jid, {
            text:
`┏═•❃༺✿༻❃•═┓
├✯ 𝐌𝐄𝐍𝐔 𝐑𝐏𝐆 👻 💰
│
├✯ Olá @${numero}!
│ Bem-vindo(a) ao sistema
│ RPG da Hu Tao!
│
├✯ ⛏️ *COLETA & TRABALHOS*
│ ⛏️ */minerar* — Minere e ganhe golds
│ 🎣 */pescar* — Pesque peixes e itens
│ 🏹 */cacar* — Cace na floresta por golds
│ 💼 */trabalhar* — Faça um bico rápido
│ ⬆️ */comprarpicareta* — Evolua sua picareta
│ 📖 */infopicareta* — Níveis, preços e ganhos
│
├✯ 🐾 *SISTEMA DE PETS*
│ 🐾 */adotarpet* — Ver ou adotar um pet
│ 📋 */perfilpet* — Perfil, estágio e bônus
│ 🏷️ */nomepet <nome>* — Mudar nome do pet
│ 🍖 */alimentar* — Alimentar (+fome/XP)
│ ⚡ */treinar* — Treinar e upar nível
│ 💖 */carinho* ou */brincar* — Subir felicidade
│ 🧭 */passear* — Explorar por recompensas
│ 🏆 */rankpet* — Top 10 pets mais fortes
│
├✯ 💰 *CARTEIRA, COFRE & TRANSAÇÕES*
│ 💰 */carteira* — Veja seu saldo e itens
│ 🏦 */banco* — Cofre protegido contra roubo
│ 📥 */deposita <valor|tudo>* — Guarda na conta
│ 📤 */sacar <valor|tudo>* — Pega p/ carteira
│ 💸 */doargold* — Transfira golds p/ alguém
│ 🏆 */rankgold* — Ranking dos mais ricos
│ ⚔️ */perfilrpg* — Seu perfil completo do RPG
│
├✯ 🎲 *APOSTAS, ROUBO & ASSALTOS*
│ 🎰 */cassino <valor>* — Caça-níquel (5x/dia)
│ 🪙 */moeda <cara|coroa> <valor>* — Cara ou coroa
│ ✊ */ppt <pedra|papel|tesoura>* — Jokenpô (15g)
│ 🕵️ */roubar @alguem* — Tente bater a carteira
│ 🏦 */assaltarbanco* — Assalto coletivo (3 a 4)
│
├✯ 🍺 *ITENS & EFEITOS*
│ 🍺 */comprarcachaca* — Compre cachaça
│ 🤪 */embebedar* — Entre na cachaça
┗═•❃༺✿༻❃•═┛`,
            mentions: [autor]
        })
    }
}