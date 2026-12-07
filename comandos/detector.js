const bosses = require("./bosses")

function detectarBoss(texto) {

    texto = texto.toLowerCase()

    for (const sigla in bosses) {

        if (texto.includes(sigla)) {

            return {
                sigla,
                nome: bosses[sigla]
            }

        }

    }

    return null

}

module.exports = detectarBoss