const fs = require("fs")
const path = require("path")
const {
    LIMITE_MINERAR_HORA,
    UMA_HORA_MS,
    lerBancoRpg,
    salvarBancoRpg,
    obterJogador,
    obterPicareta
} = require("../database/rpgHelper")
const {
    CATALOGO_PETS,
    obterPetUsuario,
    calcularBonusTrabalhoPct
} = require("../database/petHelper")

const PASTA_MIDIA = "./midia"
const LIMITE_POR_HORA = LIMITE_MINERAR_HORA

const MINAS = [
    "Mina de Minas Gerais",
    "Túnel Profundo das Sombras",
    "Caverna de Cristal Rubro",
    "Jazida Dourada do Vale",
    "Mina Abandonada da Hu Tao"
]

function formatarRestante(ms) {
    const totalSegundos = Math.max(1, Math.ceil(ms / 1000))
    const minutos = Math.floor(totalSegundos / 60)
    const segundos = totalSegundos % 60

    if (minutos > 0 && segundos > 0) return `${minutos}m e ${segundos}s`
    if (minutos > 0) return `${minutos} minuto(s)`
    return `${segundos} segundo(s)`
}

function pegarImagemMinerarAleatoria() {
    if (!fs.existsSync(PASTA_MIDIA)) {
        fs.mkdirSync(PASTA_MIDIA, { recursive: true })
        return null
    }

    const arquivos = fs
        .readdirSync(PASTA_MIDIA)
        .filter(nome => {
            const minusculo = nome.toLowerCase().trim()
            return (
                minusculo.startsWith("minerar") &&
                /\.(jpe?g|png|webp)$/i.test(minusculo)
            )
        })

    if (arquivos.length === 0) return null

    const escolhido = arquivos[Math.floor(Math.random() * arquivos.length)]
    return fs.readFileSync(path.join(PASTA_MIDIA, escolhido))
}

module.exports = {
    nome: "minerar",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const usuario =
            msg.key.participantAlt ||
            msg.key.participant ||
            jid

        if (!usuario) return

        // Reage à mensagem com a picareta ao receber /minerar
        await sock.sendMessage(jid, {
            react: {
                text: "⛏️",
                key: msg.key
            }
        })

        const agora = Date.now()
        const banco = lerBancoRpg()
        const perfil = obterJogador(banco, usuario, agora)

        if (perfil.mineracoes.length >= LIMITE_POR_HORA) {
            const maisAntiga = Math.min(...perfil.mineracoes)
            const tempoEspera = UMA_HORA_MS - (agora - maisAntiga)

            salvarBancoRpg(banco)

            await sock.sendMessage(jid, {
                react: {
                    text: "⏳",
                    key: msg.key
                }
            })

            return sock.sendMessage(jid, {
                text:
`⛏️ *MINERAÇÃO*

- @${usuario.split("@")[0]}, suas *${LIMITE_POR_HORA} chances* da hora acabaram!
- Volte em *${formatarRestante(tempoEspera)}* para minerar novamente.`,
                mentions: [usuario]
            })
        }

        // Calcula o ganho de golds conforme a picareta atual do jogador
        const picareta = obterPicareta(perfil.nivelPicareta)
        const minGold = picareta.minGold
        const maxGold = picareta.maxGold
        const goldsBase = Math.floor(Math.random() * (maxGold - minGold + 1)) + minGold

        const petUsuario = obterPetUsuario(usuario)
        const bonusPct = petUsuario ? Math.max(5, Math.round(calcularBonusTrabalhoPct(petUsuario) / 2)) : 0
        const bonusGoldPet = petUsuario ? Math.round(goldsBase * (bonusPct / 100)) : 0
        const goldsGanhos = goldsBase + bonusGoldPet

        perfil.golds += goldsGanhos
        perfil.mineracoes.push(agora)
        salvarBancoRpg(banco)

        const chancesRestantes = LIMITE_POR_HORA - perfil.mineracoes.length
        const minaSorteada = MINAS[Math.floor(Math.random() * MINAS.length)]
        const specPet = petUsuario ? CATALOGO_PETS[petUsuario.especie] : null
        const linhaPet = petUsuario && specPet
            ? `\n- *Pet (${petUsuario.apelido} Lv.${petUsuario.level}):* +${bonusGoldPet} golds (+${bonusPct}%)`
            : ""

        const textoResultado =
`⛏️ *MINERAÇÃO*

- *Parabéns!!* ✨ @${usuario.split("@")[0]} minerou *+${goldsGanhos} golds* 💰${linhaPet}
- *Picareta:* ${picareta.nome}
- *Local:* ${minaSorteada}
- *Saldo atual:* *${perfil.golds} golds*
- *Chances restantes nesta hora:* *${chancesRestantes}/${LIMITE_POR_HORA}*`

        const imagemMina = pegarImagemMinerarAleatoria()

        if (imagemMina) {
            await sock.sendMessage(jid, {
                image: imagemMina,
                caption: textoResultado,
                mentions: [usuario]
            })
        } else {
            await sock.sendMessage(jid, {
                text: textoResultado,
                mentions: [usuario]
            })
        }
    }
}