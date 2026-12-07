module.exports = async function obterGrupo(sock, jid) {

    try {

        return await sock.groupMetadata(jid)

    }

    catch (err) {

        console.log(`⚠ Não consegui acessar o grupo ${jid}.`)

        return null

    }

}