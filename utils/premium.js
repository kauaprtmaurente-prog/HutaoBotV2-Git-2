const fs = require("fs")

function isPremium(groupId) {

    if (!fs.existsSync("./database/premium.json")) {
        fs.writeFileSync("./database/premium.json", "[]")
    }

    const data = JSON.parse(fs.readFileSync("./database/premium.json"))

    return data.includes(groupId)
}

module.exports = { isPremium }